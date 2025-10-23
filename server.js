const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');
const session = require('express-session');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const config = require('./config');
const app = express();

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// Database connection pool
let pool;
async function initDatabase() {
    try {
        pool = mysql.createPool(config.database);
        console.log('✅ Database connected successfully!');
        
        // Create admin user if not exists
        const adminEmail = 'chagamreddyashokkumar@gmail.com';
        const adminPassword = 'Ashok3905@';
        const hashedPassword = await bcrypt.hash(adminPassword, 10);
        
        await pool.query(
            'INSERT IGNORE INTO users (email, password, name, is_admin) VALUES (?, ?, ?, ?)',
            [adminEmail, hashedPassword, 'Ashok Kumar', true]
        );
        
        console.log('✅ Admin user initialized');
        
    } catch (error) {
        console.error('❌ Database connection failed:', error);
        process.exit(1);
    }
}

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use(session(config.session));

// ============ MULTER CONFIGURATION (FIXED) ============
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadsDir);
    },
    filename: (req, file, cb) => {
        const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname);
        cb(null, uniqueName);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit (increased from 5MB)
    fileFilter: (req, file, cb) => {
        // Check MIME type
        const allowedMimes = [
            'image/jpeg',
            'image/jpg', 
            'image/png',
            'image/gif',
            'image/webp',
            'image/bmp'
        ];
        
        // Check file extension
        const extname = path.extname(file.originalname).toLowerCase();
        const allowedExts = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp'];
        
        const mimeValid = allowedMimes.includes(file.mimetype);
        const extValid = allowedExts.includes(extname);
        
        // Log for debugging
        console.log('📁 File Upload Check:');
        console.log('   Filename:', file.originalname);
        console.log('   MIME:', file.mimetype, mimeValid ? '✓' : '✗');
        console.log('   Extension:', extname, extValid ? '✓' : '✗');
        
        if (mimeValid && extValid) {
            return cb(null, true);
        }
        
        const error = new Error(`Invalid file: ${file.originalname}. Only JPG, PNG, GIF, WEBP images allowed. Got MIME: ${file.mimetype}`);
        cb(error);
    }
});

// Authentication middleware
const isAuthenticated = (req, res, next) => {
    if (req.session.userId) {
        next();
    } else {
        res.status(401).json({ error: 'Not authenticated' });
    }
};

const isAdmin = (req, res, next) => {
    if (req.session.userId && req.session.isAdmin) {
        next();
    } else {
        res.status(403).json({ error: 'Admin access required' });
    }
};

// ============ WEB PAGE ROUTES ============
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

app.get('/dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
});

// ============ AUTHENTICATION ROUTES ============
app.post('/api/register', async (req, res) => {
    try {
        const { email, password, name } = req.body;
        
        if (!email || !password || !name) {
            return res.status(400).json({ error: 'All fields are required' });
        }
        
        if (password.length < 6) {
            return res.status(400).json({ error: 'Password must be at least 6 characters' });
        }
        
        const hashedPassword = await bcrypt.hash(password, 10);
        await pool.query(
            'INSERT INTO users (email, password, name, is_admin) VALUES (?, ?, ?, ?)',
            [email, hashedPassword, name, false]
        );
        
        console.log('✅ New user registered:', email);
        res.json({ message: 'Registration successful! Please login.' });
        
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            res.status(400).json({ error: 'Email already exists' });
        } else {
            console.error('Registration error:', error);
            res.status(500).json({ error: 'Registration failed' });
        }
    }
});

app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required' });
        }
        
        const [users] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
        
        if (users.length === 0) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }
        
        const user = users[0];
        const validPassword = await bcrypt.compare(password, user.password);
        
        if (!validPassword) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }
        
        req.session.userId = user.id;
        req.session.userName = user.name;
        req.session.isAdmin = user.is_admin;
        
        console.log('✅ User logged in:', email, user.is_admin ? '(Admin)' : '(User)');
        
        res.json({
            message: 'Login successful',
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                isAdmin: user.is_admin
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Login failed' });
    }
});

app.post('/api/logout', (req, res) => {
    const userName = req.session.userName;
    req.session.destroy((err) => {
        if (err) {
            console.error('Logout error:', err);
            return res.status(500).json({ error: 'Logout failed' });
        }
        console.log('✅ User logged out:', userName);
        res.json({ message: 'Logged out successfully' });
    });
});

app.get('/api/auth/check', (req, res) => {
    if (req.session.userId) {
        res.json({
            authenticated: true,
            user: {
                id: req.session.userId,
                name: req.session.userName,
                isAdmin: req.session.isAdmin
            }
        });
    } else {
        res.json({ authenticated: false });
    }
});

// ============ MOVIE ROUTES ============
app.get('/api/movies', async (req, res) => {
    try {
        const [movies] = await pool.query(
            'SELECT * FROM movies ORDER BY created_at DESC'
        );
        console.log(`📽️  Fetched ${movies.length} movies`);
        res.json(movies);
    } catch (error) {
        console.error('Get movies error:', error);
        res.status(500).json({ error: 'Failed to fetch movies' });
    }
});

app.get('/api/movies/:id', async (req, res) => {
    try {
        const [movies] = await pool.query('SELECT * FROM movies WHERE id = ?', [req.params.id]);
        
        if (movies.length === 0) {
            return res.status(404).json({ error: 'Movie not found' });
        }
        
        // Get reviews with review_text column
        const [reviews] = await pool.query(
            `SELECT ur.*, u.name as user_name, ur.review_text as opinion
             FROM user_reviews ur
             JOIN users u ON ur.user_id = u.id
             WHERE ur.movie_id = ?
             ORDER BY ur.created_at DESC`,
            [req.params.id]
        );
        
        console.log(`📽️  Fetched movie: ${movies[0].title} with ${reviews.length} reviews`);
        
        res.json({
            movie: movies[0],
            reviews: reviews
        });
    } catch (error) {
        console.error('Get movie error:', error);
        res.status(500).json({ error: 'Failed to fetch movie' });
    }
});

app.post('/api/movies', isAdmin, upload.single('image'), async (req, res) => {
    try {
        const { title, review, actorsRating, productionRating, storyRating, musicRating } = req.body;
        
        // Validation
        if (!title || !review) {
            return res.status(400).json({ error: 'Title and review are required' });
        }
        
        if (!req.file) {
            return res.status(400).json({ error: 'Movie image is required' });
        }
        
        if (!actorsRating || !productionRating || !storyRating || !musicRating) {
            return res.status(400).json({ error: 'All ratings are required' });
        }
        
        const imagePath = req.file.filename; // Store just filename
        const overallRating = (
            parseFloat(actorsRating) +
            parseFloat(productionRating) +
            parseFloat(storyRating) +
            parseFloat(musicRating)
        ) / 4;
        
        const [result] = await pool.query(
            `INSERT INTO movies (title, image, admin_review, actors_rating, production_rating,
             story_rating, music_rating, overall_rating) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [title, imagePath, review, actorsRating, productionRating, storyRating, musicRating, overallRating]
        );
        
        console.log('✅ Movie added:', title, `(ID: ${result.insertId})`);
        
        res.json({
            message: 'Movie added successfully',
            movieId: result.insertId
        });
    } catch (error) {
        console.error('Add movie error:', error);
        
        // Delete uploaded file if database insert fails
        if (req.file) {
            const filePath = path.join(uploadsDir, req.file.filename);
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
                console.log('🗑️  Deleted orphaned file:', req.file.filename);
            }
        }
        
        res.status(500).json({ 
            error: 'Failed to add movie', 
            details: error.message 
        });
    }
});

app.put('/api/movies/:id', isAdmin, upload.single('image'), async (req, res) => {
    try {
        const { title, review, actorsRating, productionRating, storyRating, musicRating } = req.body;
        
        const overallRating = (
            parseFloat(actorsRating) +
            parseFloat(productionRating) +
            parseFloat(storyRating) +
            parseFloat(musicRating)
        ) / 4;
        
        let updateQuery = `UPDATE movies SET title = ?, admin_review = ?, actors_rating = ?, 
                          production_rating = ?, story_rating = ?, music_rating = ?, overall_rating = ?`;
        let queryParams = [title, review, actorsRating, productionRating, storyRating, musicRating, overallRating];
        
        if (req.file) {
            // Delete old image
            const [oldMovie] = await pool.query('SELECT image FROM movies WHERE id = ?', [req.params.id]);
            if (oldMovie.length > 0 && oldMovie[0].image) {
                const oldImagePath = path.join(uploadsDir, oldMovie[0].image);
                if (fs.existsSync(oldImagePath)) {
                    fs.unlinkSync(oldImagePath);
                    console.log('🗑️  Deleted old image:', oldMovie[0].image);
                }
            }
            
            const imagePath = req.file.filename;
            updateQuery += `, image = ?`;
            queryParams.push(imagePath);
        }
        
        updateQuery += ` WHERE id = ?`;
        queryParams.push(req.params.id);
        
        await pool.query(updateQuery, queryParams);
        
        console.log('✅ Movie updated:', title, `(ID: ${req.params.id})`);
        
        res.json({ message: 'Movie updated successfully' });
    } catch (error) {
        console.error('Update movie error:', error);
        res.status(500).json({ error: 'Failed to update movie' });
    }
});

app.delete('/api/movies/:id', isAdmin, async (req, res) => {
    try {
        // Get movie image before deleting
        const [movie] = await pool.query('SELECT image, title FROM movies WHERE id = ?', [req.params.id]);
        
        if (movie.length > 0) {
            // Delete image file
            const imagePath = path.join(uploadsDir, movie[0].image);
            if (fs.existsSync(imagePath)) {
                fs.unlinkSync(imagePath);
                console.log('🗑️  Deleted image:', movie[0].image);
            }
            
            // Delete from database
            await pool.query('DELETE FROM movies WHERE id = ?', [req.params.id]);
            
            console.log('✅ Movie deleted:', movie[0].title, `(ID: ${req.params.id})`);
            
            res.json({ message: 'Movie deleted successfully' });
        } else {
            res.status(404).json({ error: 'Movie not found' });
        }
    } catch (error) {
        console.error('Delete movie error:', error);
        res.status(500).json({ error: 'Failed to delete movie' });
    }
});

// ============ REVIEW ROUTES ============
// ✅ FIXED: Accept both 'reviewText' and 'opinion' for compatibility
app.post('/api/reviews', isAuthenticated, async (req, res) => {
    try {
        const { movieId, opinion, reviewText } = req.body;
        const reviewContent = reviewText || opinion; // Accept both field names
        
        if (!movieId) {
            return res.status(400).json({ error: 'Movie ID is required' });
        }
        
        if (!reviewContent || reviewContent.trim().length === 0) {
            return res.status(400).json({ error: 'Review cannot be empty' });
        }
        
        if (reviewContent.trim().length < 10) {
            return res.status(400).json({ error: 'Review must be at least 10 characters' });
        }
        
        // Insert into review_text column
        await pool.query(
            'INSERT INTO user_reviews (movie_id, user_id, review_text) VALUES (?, ?, ?)',
            [movieId, req.session.userId, reviewContent]
        );
        
        console.log('✅ Review posted by', req.session.userName, 'for movie ID:', movieId);
        
        res.json({ message: 'Review added successfully' });
    } catch (error) {
        console.error('Add review error:', error);
        res.status(500).json({ 
            error: 'Failed to add review', 
            details: error.message 
        });
    }
});

app.get('/api/reviews', async (req, res) => {
    try {
        const { movieId } = req.query;
        
        if (!movieId) {
            return res.status(400).json({ error: 'Movie ID is required' });
        }
        
        const [reviews] = await pool.query(
            `SELECT ur.*, u.name as user_name, ur.review_text
             FROM user_reviews ur
             JOIN users u ON ur.user_id = u.id
             WHERE ur.movie_id = ?
             ORDER BY ur.created_at DESC`,
            [movieId]
        );
        
        console.log(`💬 Fetched ${reviews.length} reviews for movie ID: ${movieId}`);
        
        res.json({ reviews: reviews });
    } catch (error) {
        console.error('Get reviews error:', error);
        res.status(500).json({ error: 'Failed to fetch reviews' });
    }
});

// ============ STATS ROUTES ============
app.get('/api/stats/users', async (req, res) => {
    try {
        const [result] = await pool.query('SELECT COUNT(*) as count FROM users WHERE is_admin = 0');
        res.json({ count: result[0].count });
    } catch (error) {
        console.error('Get users stats error:', error);
        res.json({ count: 0 });
    }
});

app.get('/api/stats/reviews', async (req, res) => {
    try {
        const [result] = await pool.query('SELECT COUNT(*) as count FROM user_reviews');
        res.json({ count: result[0].count });
    } catch (error) {
        console.error('Get reviews stats error:', error);
        res.json({ count: 0 });
    }
});

// ============ ERROR HANDLING ============
// Handle multer errors
app.use((error, req, res, next) => {
    if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ error: 'File size too large. Maximum 10MB allowed.' });
        }
        return res.status(400).json({ error: error.message });
    } else if (error) {
        console.error('❌ Error:', error.message);
        return res.status(400).json({ error: error.message });
    }
    next();
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
});

// ============ START SERVER ============
initDatabase().then(() => {
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
        console.log('\n' + '='.repeat(60));
        console.log('🚀 TFI Banisa Server Started Successfully!');
        console.log('='.repeat(60));
        console.log(`🌐 Server running at: http://localhost:${PORT}`);
        console.log(`🏠 Homepage: http://localhost:${PORT}`);
        console.log(`👨‍💼 Admin Panel: http://localhost:${PORT}/admin`);
        console.log(`🔐 Login Page: http://localhost:${PORT}/login`);
        console.log(`📊 Dashboard: http://localhost:${PORT}/dashboard`);
        console.log('='.repeat(60));
        console.log('📁 Uploads directory:', uploadsDir);
        console.log('✅ Ready to accept requests!\n');
    });
});