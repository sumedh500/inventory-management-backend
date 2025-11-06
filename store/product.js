
const { v4: uuidv4 } = require('uuid');
const { query } = require('../database');


async function addProduct(name, image, price, category_id, quantity, userId) {
    try {
        if (!name || !category_id) return { status: 400, message: 'name & category_id required' };
        const dup = await query('SELECT 1 FROM products WHERE name = ? and category_id = ?', [name, category_id]);

        if (dup.length) return ({ status: 200, message: 'duplicate name' });

        const id = uuidv4();
        const uniqueId = id

        await query(`INSERT INTO products (name, image, price, unique_id, category_id, quantity, userId)
        VALUES (?, ?, ?, ?, ?, ?, ?)`, [name, image, price, uniqueId, category_id, quantity, userId]);

        return { status: 200, message: 'product created' };
    }
    catch (error) {
        console.log(error);
        return { status: 500, message: 'something went wrong' }
    }
}

async function getProducts(userId, page = 1, limit = 10, search = '') {
    try {
        const offset = (page - 1) * limit;

        // --- Dynamic WHERE clause building ---
        let where = 'WHERE p.userId = ?';
        const params = [userId];

        // optional search term
        if (search) {
            where += ' AND (p.name LIKE ? OR p.unique_id LIKE ?)';
            const keyword = `%${search}%`;
            params.push(keyword, keyword);
        }

        // --- Main paginated query ---
        const sql = `
      SELECT p.id, p.unique_id, p.name, p.image, p.price, p.created_at, p.updated_at, p.quantity,
             c.id AS category_id, c.name AS category_name, c.unique_id AS category_unique_id
      FROM products p
      JOIN categories c ON c.id = p.category_id
      ${where}
      ORDER BY p.created_at DESC
      LIMIT ? OFFSET ?`;

        params.push(limit, offset);

        const products = await query(sql, params);

        // --- Total count for pagination metadata ---
        const countSql = `
      SELECT COUNT(*) AS total
      FROM products p
      ${where}`;
        const [countRow] = await query(countSql, params.slice(0, -2)); // remove limit+offset

        const total = countRow.total;
        const totalPages = Math.ceil(total / limit);

        return {
            status: 200,
            products,
            pagination: { currentPage: page, perPage: limit, total, totalPages },
        };
    } catch (error) {
        console.error(error);
        return { status: 500, message: 'Something went wrong' };
    }
}


async function getProductById(id) {
    try {
        if (!id) return { status: 400, message: 'id required' };

        const product = await query(`SELECT p.id, p.unique_id, p.name, p.image, p.price, p.created_at, p.updated_at,
            c.id AS category_id, c.name AS category_name, c.unique_id AS category_unique_id
        FROM products p
        JOIN categories c ON c.id = p.category_id
        WHERE p.id = ?`, [id]);

        if (!product.length) return { status: 404, message: 'product not found' };

        return { status: 200, product: product[0] };
    }
    catch (error) {
        console.log(error);
        return { status: 500, message: 'something went wrong' }
    }
}

async function deleteProduct(id) {
    try {
        if (!id) return { status: 400, message: 'id required' };
        const product = await query('SELECT * FROM products WHERE id = ?', [id]);
        if (!product.length) return { status: 404, message: 'product not found' };

        await query('DELETE FROM products WHERE id = ?', [id]);
        return { status: 200, message: 'product deleted' };
    }
    catch (error) {
        console.log(error);
        return { status: 500, message: 'something went wrong' }
    }
}

async function updateProduct(id, name, image, price, category_id, quantity) {
    try {
        if (!id || !name || !category_id) return { status: 400, message: 'id, name & category_id required' };

        const product = await query('SELECT * FROM products WHERE id = ?', [id]);
        if (!product.length) return { status: 404, message: 'product not found' };

        let res = await query('UPDATE products SET name = ?, image = ?, price = ?, quantity = ?, category_id = ?  WHERE id = ?', [name, image, price, quantity, category_id, id]);
        return { status: 200, message: 'product updated' };
    } catch (error) {
        console.log(error);
        return { status: 500, message: 'something went wrong' }
    }

}

function normalizeRow(row) {
    const required = ['name', 'image', 'price', 'unique_id', 'category_id', 'quantity'];
    for (const key of required) {
        if (row[key] === undefined || row[key] === null || row[key] === '') {
            throw new Error(`Missing required field: ${key}`);
        }
    }

    const name = String(row.name).trim();
    const image = String(row.image).trim();
    const price = Number(row.price);
    const unique_id = String(row.unique_id).trim();
    const category_id = String(row.category_id);
    const quantity = Number(row.quantity);


    return { name, image, price, unique_id, category_id, quantity };
}

module.exports = { addProduct, getProducts, getProductById, deleteProduct, updateProduct, normalizeRow };