import { randomUUID } from 'expo-crypto';
import { getDb } from './index';

export type Project = {
    id: string;
    title: string;
    created_at: number;
    updated_at: number;
    deleted_at: number | null;
};

export async function listProjects(): Promise<Project[]> {
    const db = await getDb();
    return db.getAllAsync<Project>(
        `SELECT * FROM projects WHERE deleted_at IS NULL ORDER BY updated_at DESC`
    );
}

export async function createProject(title: string): Promise<string> {
    const db = await getDb();
    const id = randomUUID();
    const now = Date.now();
    await db.runAsync(
        `INSERT INTO projects (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)`,
        id,
        title,
        now,
        now
    );
    return id;
}

// more of a soft delete; marks the row instead of removing it so sync can carry the deletion to another device
export async function deleteProject(id: string) {
    const db = await getDb();
    const now = Date.now();
    await db.runAsync(
        `UPDATE projects SET deleted_at = ?, updated_at = ? WHERE id = ?`,
        now,
        now,
        id
    );
}

export async function getProject(id: string): Promise<Project | null> {
    const db = await getDb();
    return db.getFirstAsync<Project>('SELECT * FROM projects WHERE id = ?', id);
}

export async function renameProject(id: string, title: string) {
    const db = await getDb();
    await db.runAsync(
        'UPDATE projects SET title = ?, updated_at = ? WHERE id = ?',
        title,
        Date.now(),
        id
    );
}

export type ProjectSummary = Project & { doc_count: number; total_words: number };

export async function listProjectsWithStats(): Promise<ProjectSummary[]> {
    const db = await getDb();
    return db.getAllAsync<ProjectSummary>(
        `SELECT p.*,
                COUNT(CASE WHEN i.type = 'doc' THEN 1 END) AS doc_count,
                COALESCE(SUM(CASE WHEN i.type = 'doc' THEN i.word_count END), 0) AS total_words
         FROM projects p
         LEFT JOIN items i ON i.project_id = p.id AND i.deleted_at IS NULL
         WHERE p.deleted_at IS NULL
         GROUP BY p.id
         ORDER BY p.updated_at DESC`
    );
}