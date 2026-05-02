const mongoose = require('mongoose');
require('dotenv').config();
const User = require('../models/User');

async function checkUsers() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Check all users
    const users = await User.find({});
    console.log('\nAll users in database:');
    if (users.length === 0) {
      console.log('No users found!');
    } else {
      users.forEach(user => {
        console.log(`- ${user.name} (${user.email}) - isActive: ${user.isActive}`);
      });
    }

    console.log('\nCounts:');
    console.log(`Total users: ${users.length}`);

    // Check active users
    const activeUsers = await User.find({ isActive: true });
    console.log(`Active users: ${activeUsers.length}`);

  } catch (error) {
    console.error('Error checking users:', error);
  } finally {
    // Close the database connection
    await mongoose.connection.close();
    console.log('\nDatabase connection closed');
  }
}

// Run the check
checkUsers();
