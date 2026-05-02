import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Image,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';

const RestaurantScreen = ({ route, navigation }) => {
  const { restaurantId } = route.params;
  const [restaurant, setRestaurant] = useState(null);
  const [foodItems, setFoodItems] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const { addToCart, cart, totalPrice, clearCart } = useCart();
  const { user } = useAuth();

  useEffect(() => {
    fetchRestaurantDetails();
    fetchFoodItems();
  }, [restaurantId]);

  const fetchRestaurantDetails = async () => {
    try {
      const response = await fetch(`http://localhost:5000/api/restaurants/${restaurantId}`);
      const data = await response.json();
      setRestaurant(data);
    } catch (error) {
      console.error('Error fetching restaurant details:', error);
    }
  };

  const fetchFoodItems = async () => {
    try {
      const response = await fetch(`http://localhost:5000/api/food/restaurant/${restaurantId}`);
      const data = await response.json();
      setFoodItems(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching food items:', error);
      setFoodItems([]);
    } finally {
      setLoading(false);
    }
  };

  const categories = ['all', ...new Set(foodItems?.map(item => item.category) || [])];

  const filteredFoodItems = selectedCategory === 'all' 
    ? foodItems || [] 
    : (foodItems || []).filter(item => item.category === selectedCategory);

  const handleAddToCart = (foodItem) => {
    addToCart({
      _id: foodItem._id,
      name: foodItem.name,
      price: foodItem.price,
      restaurant: restaurantId,
      restaurantName: restaurant.name,
    });
    navigation.navigate('Cart');
  };

  const handleQuickOrder = async () => {
    if (cart.length === 0) {
      alert('Your cart is empty. Add some items first!');
      return;
    }

    if (!user) {
      alert('Please login to place an order.');
      return;
    }

    // Navigate to payment with order data
    const orderData = {
      items: cart,
      totalPrice,
      orderType: 'delivery',
      deliveryAddress: user.address || '',
      specialInstructions: '',
    };

    navigation.navigate('Payment', { orderData });
  };

  const renderFoodItem = ({ item }) => (
    <View style={styles.foodItemCard}>
      <Image source={{ uri: item.image || 'https://via.placeholder.com/100' }} style={styles.foodItemImage} />
      <View style={styles.foodItemInfo}>
        <Text style={styles.foodItemName}>{item.name}</Text>
        <Text style={styles.foodItemDescription}>{item.description}</Text>
        <Text style={styles.foodItemPrice}>${item.price.toFixed(2)}</Text>
        <Text style={styles.foodItemCategory}>{item.category}</Text>
      </View>
      <TouchableOpacity
        style={styles.addButton}
        onPress={() => handleAddToCart(item)}
      >
        <Ionicons name="add" size={20} color="#fff" />
      </TouchableOpacity>
    </View>
  );

  const renderCategory = (category) => (
    <TouchableOpacity
      style={[styles.categoryChip, selectedCategory === category && styles.selectedCategory]}
      onPress={() => setSelectedCategory(category)}
    >
      <Text style={[styles.categoryChipText, selectedCategory === category && styles.selectedCategoryText]}>
        {category.charAt(0).toUpperCase() + category.slice(1)}
      </Text>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#e91e63" />
        </View>
      </SafeAreaView>
    );
  }

  if (!restaurant) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Restaurant not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{restaurant.name}</Text>
        <TouchableOpacity onPress={() => navigation.navigate('Cart')}>
          <Ionicons name="cart" size={24} color="#e91e63" />
        </TouchableOpacity>
      </View>

      <ScrollView>
        <Image source={{ uri: restaurant.image || 'https://via.placeholder.com/400' }} style={styles.restaurantImage} />
        
        <View style={styles.restaurantInfo}>
          <Text style={styles.restaurantName}>{restaurant.name}</Text>
          <Text style={styles.restaurantCuisine}>{restaurant.cuisine}</Text>
          <View style={styles.restaurantDetails}>
            <View style={styles.detailItem}>
              <Ionicons name="star" size={16} color="#ff9800" />
              <Text style={styles.detailText}>{restaurant.rating || '4.5'}</Text>
            </View>
            <View style={styles.detailItem}>
              <Ionicons name="time" size={16} color="#666" />
              <Text style={styles.detailText}>{restaurant.deliveryTime} min</Text>
            </View>
            <View style={styles.detailItem}>
              <Ionicons name="call" size={16} color="#666" />
              <Text style={styles.detailText}>{restaurant.phone}</Text>
            </View>
          </View>
          <Text style={styles.restaurantAddress}>{restaurant.address}</Text>
        </View>

        <View style={styles.categoriesContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {categories.map(renderCategory)}
          </ScrollView>
        </View>

        <View style={styles.menuContainer}>
          <Text style={styles.menuTitle}>Menu</Text>
          <FlatList
            data={filteredFoodItems}
            renderItem={renderFoodItem}
            keyExtractor={(item) => item._id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.menuList}
          />
        </View>
      </ScrollView>
      
      {cart.length > 0 && (
        <TouchableOpacity 
          style={styles.floatingOrderButton} 
          onPress={handleQuickOrder}
        >
          <Ionicons name="cart" size={24} color="#fff" />
          <View style={styles.cartBadge}>
            <Text style={styles.cartBadgeText}>{cart.length}</Text>
          </View>
          <Text style={styles.orderButtonText}>Order Now</Text>
        </TouchableOpacity>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 18,
    color: '#666',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#fff',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  restaurantImage: {
    width: '100%',
    height: 200,
  },
  restaurantInfo: {
    backgroundColor: '#fff',
    padding: 20,
  },
  restaurantName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  restaurantCuisine: {
    fontSize: 16,
    color: '#666',
    marginBottom: 10,
  },
  restaurantDetails: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 10,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailText: {
    fontSize: 14,
    color: '#666',
    marginLeft: 5,
  },
  restaurantAddress: {
    fontSize: 14,
    color: '#666',
  },
  categoriesContainer: {
    backgroundColor: '#fff',
    paddingVertical: 15,
    marginBottom: 10,
  },
  categoryChip: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
    marginHorizontal: 5,
  },
  selectedCategory: {
    backgroundColor: '#e91e63',
  },
  categoryChipText: {
    fontSize: 14,
    color: '#666',
  },
  selectedCategoryText: {
    color: '#fff',
  },
  menuContainer: {
    flex: 1,
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  menuTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  menuList: {
    paddingBottom: 20,
  },
  foodItemCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 10,
    marginBottom: 15,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  foodItemImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    marginRight: 15,
  },
  foodItemInfo: {
    flex: 1,
  },
  foodItemName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  foodItemDescription: {
    fontSize: 12,
    color: '#666',
    marginBottom: 5,
  },
  foodItemPrice: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#e91e63',
    marginBottom: 3,
  },
  foodItemCategory: {
    fontSize: 12,
    color: '#999',
  },
  addButton: {
    backgroundColor: '#e91e63',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
  },
  floatingOrderButton: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    backgroundColor: '#e91e63',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderRadius: 25,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  cartBadge: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#ff4444',
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  orderButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 10,
  },
});

export default RestaurantScreen;
