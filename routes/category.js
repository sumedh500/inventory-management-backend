
var express = require('express');
var router = express.Router();

const { getCategories, addCategory, getCategoryById, updateCategory, deleteCategory  } = require('../store/category');

// Add category
router.post('/addCategory', async (req, res) => {
    try {
        const userId = req.user.id; // From auth middleware
        const { name, description } = req.body
        const result = await addCategory(name, description, userId);
        return res.send(result);
    } catch (err) {
        console.log(err);
        return res.send({ status: 500, message: 'Server Error' });
    }
});

// Get products
router.get('/getCategories', async (req, res) => {
    try {
        const userId = req.user.id; // From auth middleware
        const result = await getCategories(userId);
        return res.send(result);
    } catch (err) {
        console.log(err);
        return res.send({ status: 500, message: 'Server Error' });
    }
});

router.get('/getCategoryById/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const result = await getCategoryById(id);
        return res.send(result);
    }
    catch (err) {
        console.log(err);
        return res.send({ status: 500, message: 'Server Error' });
    }   
});

router.post('/updateCategory/:id', async (req, res) => {
    try {
        const { name, description } = req.body;
        const { id } = req.params;
        const result = await updateCategory(id, name , description);
        return res.send(result);
    } catch (err) {
        console.log(err);
        return res.send({ status: 500, message: 'Server Error' });
    }   
});

router.post('/deleteCategory/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const result = await deleteCategory(id);
        return res.send(result);
    } catch (err) {
        console.log(err);
        return res.send({ status: 500, message: 'Server Error' });
    }
});

module.exports = router;