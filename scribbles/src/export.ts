import { Share } from 'react-native';
import { getTree, TreeEntry } from './db/items';

// Folders and docs become headings, nested by depth; doc bodies follow their heading
export function treeToMarkdown(title: string, entries: TreeEntry[]): string {
    const parts: string[] = [`# ${title}`];
    for (const e of entries) {
        const level = Math.min(e.depth + 2, 6);
        parts.push(`${'#'.repeat(level)} ${e.title}`);
        if (e.type === 'doc' && e.body.trim() !== '') parts.push(e.body.trim());
    }
    return parts.join('\n\n') + '\n';
}

export async function exportTree(
    projectId: string,
    rootId: string | null,
    title: string
) {
    const entries = await getTree(projectId, rootId);
    if (entries.length === 0) throw new Error('Nothing to export yet');
    await Share.share({ message: treeToMarkdown(title, entries), title });
}