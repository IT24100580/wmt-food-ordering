const mongoose = require('mongoose');
require('dotenv').config();
const User = require('../models/User');

async function testLogin() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Test email and password combinations
    const testEmail = 'thinukahettigedara006@gmail.com';
    const testPasswords = ['123456', 'password', 'admin123', 'Thinuka1234', 'test'];

    console.log(`\nTesting login for email: ${testEmail}`);
    
    for (const testPassword of testPasswords) {
      console.log(`\nTesting password: "${testPassword}"`);
      
      // Find user
      const user = await User.findOne({ email: testEmail });
      
      if (!user) {
        console.log('User not found');
        continue;
      }

      console.log(`User found: ${user.name}, isActive: ${user.isActive}`);

      // Check password
      const isPasswordValid = await user.comparePassword(testPassword);
      console.log(`Password valid: ${isPasswordValid}`);
      
      if (isPasswordValid) {
        console.log('✅ SUCCESS! Found correct password');
        break;
      }
    }

  } catch (error) {
    console.error('Error testing login:', error);
  } finally {
    // Close the database connection
    await mongoose.connection.close();
    console.log('\nDatabase connection closed');
  }
}

// Run the test
testLogin();
