-- Create Database
CREATE DATABASE IF NOT EXISTS movie_review_db;
USE movie_review_db;

-- Users Table (for admin and regular users)
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    name VARCHAR(100) NOT NULL,
    is_admin BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Movies Table
CREATE TABLE IF NOT EXISTS movies (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    image VARCHAR(255) NOT NULL,
    admin_review TEXT NOT NULL,
    actors_rating DECIMAL(3,1) NOT NULL,
    production_rating DECIMAL(3,1) NOT NULL,
    story_rating DECIMAL(3,1) NOT NULL,
    music_rating DECIMAL(3,1) NOT NULL,
    overall_rating DECIMAL(3,1) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- User Reviews Table
CREATE TABLE IF NOT EXISTS user_reviews (
    id INT AUTO_INCREMENT PRIMARY KEY,
    movie_id INT NOT NULL,
    user_id INT NOT NULL,
    opinion TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Insert Admin User
-- Password: Ashok3905@ (hashed)
INSERT INTO users (email, password, name, is_admin) VALUES 
('chagamreddyashokkumar@gmail.com', '$2b$10$YQqZ8Zx5X0M8K9vQ7wX5.eJXKZGx5YxvPZQGZxvPZQGZxvPZQGZxu', 'Ashok Kumar', TRUE);

-- Note: The password hash above is a placeholder. 
-- The actual hash will be created when you first login with password: Ashok3905@