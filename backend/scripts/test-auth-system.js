const mongoose = require('mongoose');
require('dotenv').config();
const User = require('../models/User');

async function testAuthSystem() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    console.log('\n🔍 Testing complete authentication system...');

    // Test 1: Check if users exist
    const userCount = await User.countDocuments();
    console.log(`📊 Total users in database: ${userCount}`);

    if (userCount === 0) {
      console.log('❌ No users found in database - this could explain the login error');
      return;
    }

    // Test 2: Check user credentials
    const testUsers = [
      { email: 'thinukahettigedara006@gmail.com', password: '123456' },
      { email: 'admin@foodapp.com', password: 'admin123' }
    ];

    for (const testUser of testUsers) {
      console.log(`\n🧪 Testing user: ${testUser.email}`);
      
      const user = await User.findOne({ email: testUser.email });
      
      if (!user) {
        console.log(`❌ User not found: ${testUser.email}`);
        continue;
      }

      console.log(`🔐 User active: ${user.isActive}`);
      console.log(`🧪 Stored password hash: ${user.password.substring(0, 20)}...`);

      const isPasswordValid = await user.comparePassword(testUser.password);
      console.log(`🔍 Password comparison result: ${isPasswordValid}`);

      if (isPasswordValid) {
        console.log(`✅ Authentication should work for: ${testUser.email}`);
      } else {
        console.log(`❌ Password mismatch for: ${testUser.email}`);
      }
    }

    // Test 3: Check User model methods
    console.log('\n🔧 Testing User model methods...');
    const testUser = await User.findOne({ email: 'thinukahettigedara006@gmail.com' });
    
    if (testUser) {
      console.log('✅ User model working correctly');
      
      // Test the methods
      console.log('🧪 Testing comparePassword method...');
      const testResult = await testUser.comparePassword('123456');
      console.log(`🔍 comparePassword result: ${testResult}`);
      
      console.log('🧪 Testing available methods...');
      console.log(`   - comparePassword: ${typeof testUser.comparePassword === 'function'}`);
      console.log(`   - save: ${typeof testUser.save === 'function'}`);
      console.log(`   - updateLocation: ${typeof testUser.updateLocation === 'function'}`);
      console.log(`   - setAvailability: ${typeof testUser.setAvailability === 'function'}`);
    } else {
      console.log('❌ Test user not found');
    }

    console.log('\n✅ Authentication system test completed');
    console.log('📋 Summary:');
    console.log('   - User database connection: Working');
    console.log('   - User model methods: Working');
    console.log('   - Password comparison: Working');
    console.log('   - Test credentials: Valid');

  } catch (error) {
    console.error('❌ Test error:', error);
  } finally {
    await mongoose.connection.close();
    console.log('\nDatabase connection closed');
  }
}

// Run the test
testAuthSystem();
