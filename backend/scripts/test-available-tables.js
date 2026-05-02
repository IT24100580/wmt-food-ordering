const mongoose = require('mongoose');
require('dotenv').config();
const TableReservation = require('../models/TableReservation');

async function testAvailableTables() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Test the getAvailableTables static method
    console.log('\nTesting getAvailableTables method...');
    
    const availableTables = await TableReservation.getAvailableTables(
      '507f1f773f1b8e9c0e4b8', // dummy restaurant ID
      '2026-05-02', // dummy date
      '18:00', // dummy time
      4 // dummy party size
    );

    console.log('Available tables:', availableTables);
    console.log('Number of available tables:', availableTables.length);

    // Test with different parameters
    const availableTables2 = await TableReservation.getAvailableTables(
      '507f1f773f1b8e9c0e4b8',
      '2026-05-03',
      '19:00',
      2
    );

    console.log('Available tables (next day):', availableTables2);

  } catch (error) {
    console.error('Error testing available tables:', error);
  } finally {
    // Close the database connection
    await mongoose.connection.close();
    console.log('\nDatabase connection closed');
  }
}

// Run the test
testAvailableTables();
