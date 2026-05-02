const mongoose = require('mongoose');
require('dotenv').config();
const DeliveryPerson = require('../models/DeliveryPerson');

async function testDeliveryPersonsAPI() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Test the same query that the API would make
    const query = { isActive: true };
    const deliveryPersons = await DeliveryPerson.find(query)
      .limit(10)
      .skip(0)
      .sort({ createdAt: -1 });

    const total = await DeliveryPerson.countDocuments(query);

    console.log('Delivery persons found:', deliveryPersons.length);
    console.log('Total delivery persons:', total);
    
    deliveryPersons.forEach((person, index) => {
      console.log(`${index + 1}. ${person.name} (${person.email}) - Available: ${person.isAvailable}`);
    });

  } catch (error) {
    console.error('Error testing delivery persons API:', error);
  } finally {
    // Close the database connection
    await mongoose.connection.close();
    console.log('\nDatabase connection closed');
  }
}

// Run the test
testDeliveryPersonsAPI();
