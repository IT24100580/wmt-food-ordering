const mongoose = require('mongoose');
const Admin = require('./models/Admin');
require('dotenv').config();

async function createAdmin() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('Connected to MongoDB');

    // Delete existing admin if exists
    await Admin.deleteOne({ email: process.env.ADMIN_EMAIL });
    console.log('Deleted existing admin account');

    // Create new admin
    const newAdmin = new Admin({
      name: 'System Administrator',
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
      role: 'super_admin',
      isActive: true
    });

    await newAdmin.save();
    console.log('New admin account created successfully');
    console.log(`Email: ${process.env.ADMIN_EMAIL}`);
    console.log(`Password: ${process.env.ADMIN_PASSWORD}`);

    // Test login
    const testAdmin = await Admin.findOne({ email: process.env.ADMIN_EMAIL });
    const isPasswordValid = await testAdmin.comparePassword(process.env.ADMIN_PASSWORD);
    console.log(`Password validation test: ${isPasswordValid ? 'PASSED' : 'FAILED'}`);

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await mongoose.disconnect();
  }
}

createAdmin();
