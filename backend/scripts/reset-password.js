const mongoose = require('mongoose');
require('dotenv').config();
const User = require('../models/User');

async function resetPassword() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    const email = 'thinukahettigedara006@gmail.com';
    const newPassword = '123456';

    // Find user
    const user = await User.findOne({ email });
    
    if (!user) {
      console.log('User not found');
      return;
    }

    console.log(`Found user: ${user.name}`);

    // Update password (this will trigger the pre-save hook to hash it)
    user.password = newPassword;
    await user.save();

    console.log('Password reset successfully!');
    console.log(`Email: ${email}`);
    console.log(`New password: ${newPassword}`);

    // Test the new password
    const isValid = await user.comparePassword(newPassword);
    console.log(`Password verification test: ${isValid ? '✅ PASSED' : '❌ FAILED'}`);

  } catch (error) {
    console.error('Error resetting password:', error);
  } finally {
    // Close the database connection
    await mongoose.connection.close();
    console.log('\nDatabase connection closed');
  }
}

// Run the reset
resetPassword();
