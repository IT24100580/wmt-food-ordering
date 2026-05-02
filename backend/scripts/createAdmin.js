const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// Import Admin model
const Admin = require('../models/Admin');

const createDefaultAdmin = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/food-ordering-app');
    console.log('Connected to MongoDB');

    // Check if admin already exists
    const existingAdmin = await Admin.findOne({ email: 'admin@foodapp.com' });
    
    if (existingAdmin) {
      console.log('Admin user already exists');
      console.log('Email: admin@foodapp.com');
      console.log('Password: admin123');
      return;
    }

    // Create default admin
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash('admin123', salt);

    const defaultAdmin = new Admin({
      name: 'Default Admin',
      email: 'admin@foodapp.com',
      password: hashedPassword,
      role: 'super_admin',
      permissions: {
        restaurants: true,
        food: true,
        orders: true,
        users: true,
        categories: true,
        reviews: true,
        reservations: true,
        delivery_persons: true
      },
      isActive: true
    });

    await defaultAdmin.save();
    console.log('Default admin created successfully');
    console.log('Email: admin@foodapp.com');
    console.log('Password: admin123');
    
  } catch (error) {
    console.error('Error creating admin:', error);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }
};

createDefaultAdmin();
