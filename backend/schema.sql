CREATE TABLE users (
	id INTEGER NOT NULL, 
	name VARCHAR(100) NOT NULL, 
	email VARCHAR(255) NOT NULL, 
	password_hash VARCHAR(255) NOT NULL, 
	created_at DATETIME NOT NULL, 
	PRIMARY KEY (id)
);
CREATE UNIQUE INDEX ix_users_email ON users (email);
CREATE TABLE estimates (
	id INTEGER NOT NULL, 
	user_id INTEGER NOT NULL, 
	brand VARCHAR(100) NOT NULL, 
	model VARCHAR(100) NOT NULL, 
	year INTEGER NOT NULL, 
	fuel VARCHAR(30) NOT NULL, 
	transmission VARCHAR(30) NOT NULL, 
	power FLOAT NOT NULL, 
	mileage INTEGER NOT NULL, 
	estimated_price FLOAT NOT NULL, 
	created_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id)
);
CREATE INDEX ix_estimates_user_id ON estimates (user_id);
CREATE TABLE listings (
	id INTEGER NOT NULL, 
	user_id INTEGER NOT NULL, 
	brand VARCHAR(100) NOT NULL, 
	model VARCHAR(100) NOT NULL, 
	year INTEGER NOT NULL, 
	fuel VARCHAR(30) NOT NULL, 
	transmission VARCHAR(30) NOT NULL, 
	power FLOAT NOT NULL, 
	mileage INTEGER NOT NULL, 
	asking_price FLOAT NOT NULL, 
	description TEXT, 
	created_at DATETIME NOT NULL, image_url VARCHAR(255), estimated_price FLOAT, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id)
);
CREATE INDEX ix_listings_user_id ON listings (user_id);
