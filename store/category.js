const { v4: uuidv4 } = require('uuid');
const { query } = require('../database');

async function addCategory(name, description='', userId) {
    try {
        if (!name) return { status: 400, message: 'name required' };

        const dup = await query('SELECT 1 FROM categories WHERE name = ? and userId = ?', [name, userId]);
        if (dup.length) return ({ status: 200, message: 'duplicate name' });

        const id = uuidv4();
        const uniqueId = id
        await query('INSERT INTO categories (name, unique_id, description, userId) VALUES (?, ?, ?, ?)', [name, uniqueId, description, userId]);

        return { status: 200, message: 'category created' };

    } catch (error) {
        console.log(error);
        return { status: 500, message: 'something went wrong' }
    }
}

async function getCategories(userId) {
    try {
        const products = await query('SELECT * FROM categories where userId = ?', [userId]);
        return { status: 200, products };
    } catch (error) {
        console.log(error);
        return { status: 500, message: 'something went wrong' }
    }
}

async function getCategoryById(id) {
    try {
        if (!id) return { status: 400, message: 'id required' };

        const category = await query('SELECT * FROM categories WHERE id = ?', [id]);

        if (!category.length) return { status: 404, message: 'category not found' };

        return { status: 200, category: category[0] };
    } catch (error) {
        console.log(error);
        return { status: 500, message: 'something went wrong' }
    }
}

async function updateCategory(id, name, description) {
    try {
        if (!id || !name) return { status: 400, message: 'id & name required' };

        const category = await query('SELECT * FROM categories WHERE id = ?', [id]);
        if (!category.length) return { status: 404, message: 'category not found' };

        const dup = await query('SELECT 1 FROM categories WHERE name = ? AND id != ?', [name, id]);
        if (dup.length) return ({ status: 200, message: 'duplicate name' });

        await query('UPDATE categories SET name = ?, description = ? WHERE id = ?', [name, description, id]);

        return { status: 200, message: 'category updated' };
    } catch (error) {
        console.log(error);
        return { status: 500, message: 'something went wrong' }
    }
}

async function deleteCategory(id) {
    try {
        if (!id) return { status: 400, message: 'id required' };
        const category = await query('SELECT * FROM categories WHERE id = ?', [id]);

        if (!category.length) return { status: 404, message: 'category not found' };
        await query('DELETE FROM categories WHERE id = ?', [id]);

        return { status: 200, message: 'category deleted' };
    } catch (error) {
        console.log(error);
        return { status: 500, message: 'something went wrong' }
    }
}

module.exports = { addCategory, getCategories, getCategoryById, updateCategory, deleteCategory };