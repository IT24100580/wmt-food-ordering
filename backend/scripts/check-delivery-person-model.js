const mongoose = require('mongoose');
require('dotenv').config();
const DeliveryPerson = require('../models/DeliveryPerson');

async function checkDeliveryPersonModel() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Check all delivery persons in DeliveryPerson model
    const deliveryPersons = await DeliveryPerson.find({});
    console.log('\nDelivery persons in DeliveryPerson model:');
    if (deliveryPersons.length === 0) {
      console.log('No delivery persons found in DeliveryPerson model!');
    } else {
      deliveryPersons.forEach(person => {
        console.log(`- ${person.name} (${person.email}) - isActive: ${person.isActive}, isAvailable: ${person.isAvailable}`);
      });
    }

    console.log('\nCounts:');
    console.log(`Total delivery persons in DeliveryPerson model: ${deliveryPersons.length}`);

    // Check active delivery persons
    const activeDeliveryPersons = await DeliveryPerson.find({ isActive: true });
    console.log(`Active delivery persons: ${activeDeliveryPersons.length}`);

  } catch (error) {
    console.error('Error checking DeliveryPerson model:', error);
  } finally {
    // Close the database connection
    await mongoose.connection.close();
    console.log('\nDatabase connection closed');
  }
}

// Run the check
checkDeliveryPersonModel();
