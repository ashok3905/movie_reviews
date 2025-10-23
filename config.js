// Database Configuration
// IMPORTANT: Change these values to match your MySQL setup

module.exports = {
    database: {
        host: 'localhost',
        user: 'root',              // Change this to your MySQL username
        password: 'Ashok3905@',              // Change this to your MySQL password
        database: 'movie_review_db',
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0
    },
    session: {
        secret: 'movie-review-secret-key-2024',
        resave: false,
        saveUninitialized: false,
        cookie: {
            maxAge: 24 * 60 * 60 * 1000 // 24 hours
        }
    },
    server: {
        port: 3000
    }
};