const mongoose = require('mongoose');
require('dotenv').config();
const User = require('../models/User');

async function checkDeliveryPersons() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Check all users
    const allUsers = await User.find({});
    console.log('\nAll users in database:');
    allUsers.forEach(user => {
      console.log(`- ${user.name} (${user.email}) - isDeliveryPerson: ${user.isDeliveryPerson}, isActive: ${user.isActive}`);
    });

    // Check delivery persons specifically
    const deliveryPersons = await User.find({ isDeliveryPerson: true });
    console.log('\nDelivery persons found:');
    if (deliveryPersons.length === 0) {
      console.log('No delivery persons found!');
    } else {
      deliveryPersons.forEach(person => {
        console.log(`- ${person.name} (${person.email}) - isActive: ${person.isActive}`);
      });
    }

    // Check active delivery persons
    const activeDeliveryPersons = await User.find({ isDeliveryPerson: true, isActive: true });
    console.log('\nActive delivery persons found:');
    if (activeDeliveryPersons.length === 0) {
      console.log('No active delivery persons found!');
    } else {
      activeDeliveryPersons.forEach(person => {
        console.log(`- ${person.name} (${person.email})`);
      });
    }

    console.log('\nCounts:');
    console.log(`Total users: ${allUsers.length}`);
    console.log(`Total delivery persons: ${deliveryPersons.length}`);
    console.log(`Active delivery persons: ${activeDeliveryPersons.length}`);

  } catch (error) {
    console.error('Error checking delivery persons:', error);
  } finally {
    // Close the database connection
    await mongoose.connection.close();
    console.log('\nDatabase connection closed');
  }
}

// Run the check
checkDeliveryPersons();
