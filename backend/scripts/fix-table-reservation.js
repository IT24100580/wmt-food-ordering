const mongoose = require('mongoose');
require('dotenv').config();
const TableReservation = require('../models/TableReservation');

async function fixTableReservation() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Check existing reservations
    const reservations = await TableReservation.find({});
    console.log(`Found ${reservations.length} reservations`);

    // Fix reservations that don't have confirmation codes
    let fixedCount = 0;
    for (const reservation of reservations) {
      if (!reservation.confirmationCode) {
        reservation.confirmationCode = reservation.generateConfirmationCode();
        await reservation.save();
        fixedCount++;
        console.log(`Fixed reservation for ${reservation.customerName} - Table ${reservation.tableNumber}`);
      }
    }

    console.log(`\nFixed ${fixedCount} reservations`);
    console.log('Table reservation system should now work correctly!');

  } catch (error) {
    console.error('Error fixing table reservations:', error);
  } finally {
    // Close the database connection
    await mongoose.connection.close();
    console.log('\nDatabase connection closed');
  }
}

// Run the fix
fixTableReservation();
