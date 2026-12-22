import { randomUUID } from "expo-crypto";
import { getDb } from "./index";

export type ItemType = 'folder' | 'doc';

export type ItemSummary = {
    id: string;
    project_id: string;
    parent_id: string | null;
    type: ItemType;
    title: string;
    sort_order: number;
    word_count: number;
    updated_at: number;
};

export type Item = ItemSummary & {
    body: string;
    deleted_at: number | null;
};

function countWords(text: string): number {
    const trimmed = text.trim();
    return trimmed === '' ? 0 : trimmed.split(/\s+/).length;
}

export async function listItems(
    projectId: string,
    parentId: string | null
): Promise<ItemSummary[]> {
    const db = await getDb();
    return db.getAllAsync<ItemSummary>(
        `SELECT id, project_id, parent_id, type, title, sort_order, word_count, updated_at
        FROM items
        WHERE project_id = ? AND parent_id IS ? AND deleted_at IS NULL
        ORDER BY sort_order ASC`,
    projectId,
    parentId
    );
}

export async function createItem(
    projectId: string,
    parentId: string | null,
    type: ItemType,
    title: string
): Promise<string> {
    const db = await getDb();
    const id = randomUUID();
    const now = Date.now();

    const row = await db.getFirstAsync<{ max_order: number }>(
        `SELECT COALESCE(MAX(sort_order), 0) AS max_order
        FROM items WHERE project_id = ? AND parent_id IS ?`,
        projectId,
        parentId
    );
    const sortOrder = (row?.max_order ?? 0) + 10;

    await db.runAsync(
        `INSERT INTO items (id, project_id, parent_id, type, title, sort_order, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
        id,
        projectId,
        parentId,
        type,
        title,
        sortOrder,
        now
    );

    await db.runAsync('UPDATE projects SET updated_at = ? WHERE id = ?', now, projectId);
    return id;
}

export async function getItem(id: string): Promise<Item | null> {
    const db = await getDb();
    return db.getFirstAsync<Item>('SELECT * FROM items WHERE id = ?', id);
}

export async function updateItem(
    id: string,
    changes: { title?: string; body?: string }
) {
    const db = await getDb();
    const now = Date.now();
    if (changes.body !== undefined) {
        await db.runAsync(
            'UPDATE items SET body = ?, word_count = ?, updated_at = ? WHERE id = ?',
            changes.body,
            countWords(changes.body),
            now,
            id
        );
    }
    if (changes.title !== undefined) {
        await db.runAsync(
            'UPDATE items SET title = ?, updated_at = ? WHERE id = ?',
            changes.title,
            now,
            id
        );
    }
}

// delete
export async function deleteItem(id: string) {
    const db = await getDb();
    const now = Date.now();
    await db.runAsync(
        `UPDATE items SET deleted_at = ?, updated_at = ?
         WHERE id IN (
           WITH RECURSIVE sub(id) AS (
             SELECT id FROM items WHERE id = ?
             UNION ALL
             SELECT i.id FROM items i JOIN sub s ON i.parent_id = s.id
           )
           SELECT id FROM sub
         )`,
        now,
        now,
        id
    );
}

export type FolderStats = { doc_count: number; total_words: number };

// Stats for every folder at this level, counting docs at any depth inside each
export async function getFolderStats(
    projectId: string,
    parentId: string | null
): Promise<Record<string, FolderStats>> {
    const db = await getDb();
    const rows = await db.getAllAsync<{
        root_id: string;
        doc_count: number;
        total_words: number;
    }>(
        `WITH RECURSIVE tree(root_id, id, type, word_count) AS (
            SELECT id, id, type, word_count FROM items
            WHERE project_id = ? AND parent_id IS ? AND type = 'folder' AND deleted_at IS NULL
            UNION ALL
            SELECT t.root_id, c.id, c.type, c.word_count
            FROM items c JOIN tree t ON c.parent_id = t.id
            WHERE c.deleted_at IS NULL
        )
        SELECT root_id,
            COUNT(CASE WHEN type = 'doc' THEN 1 END) AS doc_count,
            COALESCE(SUM(CASE WHEN type = 'doc' THEN word_count END), 0) AS total_words
        FROM tree
        GROUP BY root_id`,
        projectId,
        parentId
    );
    const stats: Record<string, FolderStats> = {};
    for (const r of rows) {
        stats[r.root_id] = { doc_count: r.doc_count, total_words: r.total_words };
    }
    return stats;
}

export type FolderRow = { id: string; parent_id: string | null; title: string };

export async function getAllFolders(projectId: string): Promise<FolderRow[]> {
    const db = await getDb();
    return db.getAllAsync<FolderRow>(
        `SELECT id, parent_id, title FROM items
        WHERE project_id = ? AND type = 'folder' AND deleted_at IS NULL
        ORDER BY sort_order ASC`,
        projectId
    );
}

// Moves an item to the end of another folder (or top level if newParentId is null)
export async function moveItem(id: string, newParentId: string | null) {
    const db = await getDb();
    const item = await db.getFirstAsync<{ project_id: string}>(
        'SELECT project_id FROM items WHERE id = ?',
        id
    );
    if (!item) return;

    // Refuse to move folder into itself or anything inside it
    if (newParentId) {
        const bad = await db.getFirstAsync<{ id: string }>(
            `WITH RECURSIVE sub(id) AS (
                SELECT id FROM items WHERE id = ?
                UNION ALL
                SELECT i.id FROM items i JOIN sub s ON i.parent_id = s.id
            )
            SELECT id FROM sub WHERE id = ?`,
            id,
            newParentId
        );
        if (bad) throw new Error('Cannot move a folder into itself');
    }

    const row = await db.getFirstAsync<{ max_order: number }>(
        `SELECT COALESCE(MAX(sort_order), 0) AS max_order
        FROM items WHERE project_id = ? AND parent_id IS ?`,
        item.project_id,
        newParentId
    );
    const now = Date.now();
    await db.runAsync(
        'UPDATE items SET parent_id = ?, sort_order = ?, updated_at = ? WHERE id = ?',
        newParentId,
        (row?.max_order ?? 0) + 10,
        now,
        id
    );
}

export type TreeEntry = {
    id: string;
    type: ItemType;
    title: string;
    body: string;
    word_count: number;
    depth: number;
};

type TreeRow = {
    id: string;
    parent_id: string | null;
    type: ItemType;
    title: string;
    body: string;
    word_count: number;
};

// Everything under rootId (or the whole project if null), in reading order
export async function getTree(
    projectId: string,
    rootId: string | null
): Promise<TreeEntry[]> {
    const db = await getDb();
    const rows = await db.getAllAsync<TreeRow>(
        `SELECT id, parent_id, type, title, body, word_count
         FROM items
         WHERE project_id = ? AND deleted_at IS NULL
         ORDER BY sort_order ASC`,
        projectId
    );

    const children = new Map<string | null, TreeRow[]>();
    for (const r of rows) {
        const list = children.get(r.parent_id) ?? [];
        list.push(r);
        children.set(r.parent_id, list);
    }

    const out: TreeEntry[] = [];
    const walk = (parent: string | null, depth: number) => {
        for (const r of children.get(parent) ?? []) {
            out.push({
                id: r.id,
                type: r.type,
                title: r.title,
                body: r.body,
                word_count: r.word_count,
                depth,
            });
            if (r.type === 'folder') walk(r.id, depth + 1);
        }
    };
    walk(rootId, 0);
    return out;
}

// Place an item between two neighbors (either can be null at the ends of the list)
export async function reorderItem(
    movedId: string,
    prevId: string | null,
    nextId: string | null
) {
    const db = await getDb();

    const orderOf = async (id: string | null) => {
        if (!id) return null;
        const r = await db.getFirstAsync<{ sort_order: number }>(
            'SELECT sort_order FROM items WHERE id = ?',
            id
        );
        return r ? r.sort_order : null;
    };

    const prev = await orderOf(prevId);
    const next = await orderOf(nextId);
    if (prev === null && next === null) return;

    let newOrder: number;
    if (prev === null) newOrder = (next as number) - 10;
    else if (next === null) newOrder = prev + 10;
    else newOrder = Math.floor((prev + next) / 2);

    const collides =
        (prev !== null && newOrder <= prev) || (next !== null && newOrder >= next);
    const now = Date.now();

    if (!collides) {
        await db.runAsync(
            'UPDATE items SET sort_order = ?, updated_at = ? WHERE id = ?',
            newOrder,
            now,
            movedId
        );
        return;
    }

    // Gap ran out: renumber this whole level as 10, 20, 30...
    const moved = await db.getFirstAsync<{ project_id: string; parent_id: string | null }>(
        'SELECT project_id, parent_id FROM items WHERE id = ?',
        movedId
    );
    if (!moved) return;
    const siblings = await db.getAllAsync<{ id: string }>(
        `SELECT id FROM items
         WHERE project_id = ? AND parent_id IS ? AND deleted_at IS NULL AND id != ?
         ORDER BY sort_order ASC`,
        moved.project_id,
        moved.parent_id,
        movedId
    );
    const at = prevId ? siblings.findIndex((s) => s.id === prevId) + 1 : 0;
    siblings.splice(at, 0, { id: movedId });

    await db.withTransactionAsync(async () => {
        for (let i = 0; i < siblings.length; i++) {
            await db.runAsync(
                'UPDATE items SET sort_order = ?, updated_at = ? WHERE id = ?',
                (i + 1) * 10,
                now,
                siblings[i].id
            );
        }
    });
}