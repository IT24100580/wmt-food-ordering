const mongoose = require('mongoose');
require('dotenv').config();
const Order = require('../models/Order');

async function deleteTestOrder() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Find the test order by order number
    const testOrderNumber = 'TEST-1777711690945';
    const testOrder = await Order.findOne({ orderNumber: testOrderNumber });

    if (!testOrder) {
      console.log(`Test order with number ${testOrderNumber} not found`);
      return;
    }

    console.log('Found test order:', {
      id: testOrder._id,
      orderNumber: testOrder.orderNumber,
      trackingNumber: testOrder.trackingNumber,
      status: testOrder.status,
      totalPrice: testOrder.totalPrice
    });

    // Delete the test order
    const deletedOrder = await Order.findByIdAndDelete(testOrder._id);
    
    if (deletedOrder) {
      console.log('Successfully deleted test order:', deletedOrder.orderNumber);
    } else {
      console.log('Failed to delete test order');
    }

  } catch (error) {
    console.error('Error deleting test order:', error);
  } finally {
    // Close the database connection
    await mongoose.connection.close();
    console.log('Database connection closed');
  }
}

// Run the deletion
deleteTestOrder();
