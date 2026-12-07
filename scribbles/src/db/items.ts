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

// soft delete (not connected yet)
export async function deleteItem(id: string) {
    const db = await getDb();
    const now = Date.now();
    await db.runAsync(
        'UPDATE items SET deleted_at = ?, updated_at = ? WHERE id = ?',
        now,
        now,
        id
    );
}