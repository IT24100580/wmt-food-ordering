const mongoose = require('mongoose');
const Category = require('../models/Category');
require('dotenv').config();

const sampleCategories = [
  { name: 'Pizza', description: 'Delicious pizzas with various toppings' },
  { name: 'Burgers', description: 'Juicy burgers and sandwiches' },
  { name: 'Sushi', description: 'Fresh Japanese sushi and rolls' },
  { name: 'Chinese', description: 'Authentic Chinese cuisine' },
  { name: 'Italian', description: 'Traditional Italian dishes' },
  { name: 'Mexican', description: 'Spicy Mexican food' },
  { name: 'Indian', description: 'Flavorful Indian curries and dishes' },
  { name: 'Thai', description: 'Authentic Thai cuisine' }
];

async function addSampleCategories() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('Connected to MongoDB');

    // Clear existing categories
    await Category.deleteMany({});
    console.log('Cleared existing categories');

    // Add sample categories
    const categories = await Category.insertMany(sampleCategories);
    console.log(`Added ${categories.length} sample categories:`);
    categories.forEach(cat => console.log(`- ${cat.name}`));

    console.log('Sample categories added successfully!');
  } catch (error) {
    console.error('Error adding sample categories:', error);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }
}

addSampleCategories();
