const mongoose = require('mongoose');
require('dotenv').config();
const User = require('../models/User');

async function debugLogin() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Test with the email you're using
    const testEmail = 'thinukahettigedara006@gmail.com';
    const testPassword = '123456';

    console.log(`\n🔍 Testing login with email: ${testEmail}`);
    console.log(`🔍 Testing login with password: ${testPassword}`);

    // Find the user
    const user = await User.findOne({ email: testEmail });
    
    if (!user) {
      console.log('❌ User not found in database');
      return;
    }

    console.log(`👤 Found user: ${user.name}`);
    console.log(`📧 User is active: ${user.isActive}`);
    console.log(`🔐 User is delivery person: ${user.isDeliveryPerson}`);

    // Test password comparison
    const isPasswordValid = await user.comparePassword(testPassword);
    console.log(`\n🔍 Password comparison result: ${isPasswordValid}`);
    console.log(`🔍 Stored password hash: ${user.password}`);

    if (!isPasswordValid) {
      console.log('❌ PASSWORD MISMATCH DETECTED!');
      console.log('💡 This explains the login error: "Invalid email or password"');
      console.log('💡 The stored password does not match the test password');
      
      // Reset the password to the known working value
      user.password = testPassword;
      await user.save();
      console.log('✅ Password has been reset to: ' + testPassword);
      console.log('💡 Try logging in again with the same credentials');
    } else {
      console.log('✅ Password comparison successful');
      console.log('💡 The login should work with these credentials');
    }

  } catch (error) {
    console.error('❌ Debug error:', error);
  } finally {
    await mongoose.connection.close();
    console.log('\nDatabase connection closed');
  }
}

// Run the debug
debugLogin();
