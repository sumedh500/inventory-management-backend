var express = require('express');
var router = express.Router();

const { createUser, findUserByEmail, verifyPassword, signToken } = require('../store/user');
// Create user

router.post('/createUser', async (req, res) => {
  try {
    const { email, password } = req.body;
    const result = await createUser(email, password);
    return res.send(result);
  } catch (err) {
    return res.send({ status: 500, message: 'Server Error' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = (req.body || {});
    if (!email || !password)
      return res.status(400).json({ message: 'email, password are required' });

    const user = await findUserByEmail(email);
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });

    const ok = await verifyPassword(password, user.password_hash);
    if (!ok) return res.status(401).json({ message: 'Invalid credentials' });

    const token = await signToken({ id: user.id, email: user.email });

    // Return a lean user object
    const safeUser = { id: user.id, name: user.name, email: user.email, created_at: user.created_at };
    return res.json({ status: 200, token, user: safeUser });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ message: 'Server error' });
  }
})

module.exports = router;
