import { getDb } from './index';
import { ItemType } from './items';

export type TrashEntry = {
    kind: 'project' | 'item';
    id: string;
    type: ItemType | 'project';
    title: string;
    deleted_at: number;
    project_title: string | null;
};

export async function listTrash(): Promise<TrashEntry[]> {
    const db = await getDb();

    // Only the "roots" of each deletion: skip items whose parent was deleted in the same action
    const items = await db.getAllAsync<{
        id: string;
        type: ItemType;
        title: string;
        deleted_at: number;
        project_title: string;
    }>(
        `SELECT i.id, i.type, i.title, i.deleted_at, p.title AS project_title
         FROM items i
         JOIN projects p ON p.id = i.project_id AND p.deleted_at IS NULL
         LEFT JOIN items par ON par.id = i.parent_id
         WHERE i.deleted_at IS NOT NULL
           AND (par.id IS NULL OR par.deleted_at IS NULL OR par.deleted_at != i.deleted_at)`
    );

    const projects = await db.getAllAsync<{ id: string; title: string; deleted_at: number }>(
        'SELECT id, title, deleted_at FROM projects WHERE deleted_at IS NOT NULL'
    );

    const out: TrashEntry[] = [
        ...items.map((r) => ({
            kind: 'item' as const,
            id: r.id,
            type: r.type,
            title: r.title,
            deleted_at: r.deleted_at,
            project_title: r.project_title,
        })),
        ...projects.map((r) => ({
            kind: 'project' as const,
            id: r.id,
            type: 'project' as const,
            title: r.title,
            deleted_at: r.deleted_at,
            project_title: null,
        })),
    ];
    return out.sort((a, b) => b.deleted_at - a.deleted_at);
}

export async function restoreProject(id: string) {
    const db = await getDb();
    await db.runAsync(
        'UPDATE projects SET deleted_at = NULL, updated_at = ? WHERE id = ?',
        Date.now(),
        id
    );
}

export async function restoreItem(id: string) {
    const db = await getDb();
    const row = await db.getFirstAsync<{
        project_id: string;
        parent_id: string | null;
        deleted_at: number | null;
    }>('SELECT project_id, parent_id, deleted_at FROM items WHERE id = ?', id);
    if (!row || row.deleted_at === null) return;

    // If the parent folder is still deleted (or gone), restore to the top level instead
    let newParent = row.parent_id;
    if (newParent) {
        const p = await db.getFirstAsync<{ deleted_at: number | null }>(
            'SELECT deleted_at FROM items WHERE id = ?',
            newParent
        );
        if (!p || p.deleted_at !== null) newParent = null;
    }

    // Restore the item plus everything that was deleted in the same action
    await db.runAsync(
        `UPDATE items SET deleted_at = NULL, updated_at = ?
         WHERE id IN (
           WITH RECURSIVE sub(id) AS (
             SELECT id FROM items WHERE id = ?
             UNION ALL
             SELECT i.id FROM items i JOIN sub s ON i.parent_id = s.id
             WHERE i.deleted_at = ?
           )
           SELECT id FROM sub
         )`,
        Date.now(),
        id,
        row.deleted_at
    );

    if (newParent !== row.parent_id) {
        const max = await db.getFirstAsync<{ max_order: number }>(
            `SELECT COALESCE(MAX(sort_order), 0) AS max_order
             FROM items WHERE project_id = ? AND parent_id IS ?`,
            row.project_id,
            newParent
        );
        await db.runAsync(
            'UPDATE items SET parent_id = ?, sort_order = ? WHERE id = ?',
            newParent,
            (max?.max_order ?? 0) + 10,
            id
        );
    }
}

// Permanent. Foreign keys cascade, so a folder's contents and a project's items go too.
export async function purgeItem(id: string) {
    const db = await getDb();
    await db.runAsync('DELETE FROM items WHERE id = ?', id);
}

export async function purgeProject(id: string) {
    const db = await getDb();
    await db.runAsync('DELETE FROM projects WHERE id = ?', id);
}

export async function emptyTrash() {
    const db = await getDb();
    await db.runAsync('DELETE FROM items WHERE deleted_at IS NOT NULL');
    await db.runAsync('DELETE FROM projects WHERE deleted_at IS NOT NULL');
}