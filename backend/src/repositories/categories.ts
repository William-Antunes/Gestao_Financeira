import type pg from 'pg'
import type { Category, CategoryKind } from '../types.js'



export async function listCategories(pool:pg.Pool): Promise<Category[]> {
    const res = await pool.query('SELECT id, name, kind FROM categories ORDER BY id')
    return res.rows
    
}

export async function createCategory(pool:pg.Pool, name:string, kind:CategoryKind): Promise<Category>{
    const res = await pool.query('INSERT INTO categories (name, kind) VALUES ($1, $2) RETURNING id, name, kind',[name, kind])
    return res.rows[0]
}

export async function renameCategory(pool:pg.Pool, id: number, name: string): Promise<Category | null> {
    const res = await pool.query('UPDATE categories SET name = $1 WHERE id = $2 RETURNING id, name, kind',[name, id])
    return res.rows[0] ?? null
}