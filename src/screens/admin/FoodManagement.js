import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  ScrollView,
  Picker,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';

const FoodManagement = ({ navigation }) => {
  const [foodItems, setFoodItems] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingFood, setEditingFood] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: '',
    category: '',
    restaurant: '',
    image: '',
    isAvailable: true,
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [foodResponse, restaurantResponse, categoryResponse] = await Promise.all([
        fetch('http://localhost:5000/api/food'),
        fetch('http://localhost:5000/api/restaurants'),
        fetch('http://localhost:5000/api/categories'),
      ]);
      
      const foodData = await foodResponse.json();
      const restaurantData = await restaurantResponse.json();
      const categoryData = await categoryResponse.json();
      
      setFoodItems(foodData);
      setRestaurants(restaurantData);
      setCategories(categoryData);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const handleAddFood = () => {
    setEditingFood(null);
    setFormData({
      name: '',
      description: '',
      price: '',
      category: '',
      restaurant: '',
      image: '',
      isAvailable: true,
    });
    setModalVisible(true);
  };

  const handleEditFood = (food) => {
    setEditingFood(food);
    setFormData({
      name: food.name,
      description: food.description,
      price: food.price.toString(),
      category: food.category,
      restaurant: food.restaurant,
      image: food.image || '',
      isAvailable: food.isAvailable,
    });
    setModalVisible(true);
  };

  const handleDeleteFood = (foodId) => {
    Alert.alert(
      'Delete Food Item',
      'Are you sure you want to delete this food item?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await fetch(`http://localhost:5000/api/food/${foodId}`, {
                method: 'DELETE',
              });
              fetchData();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete food item');
            }
          },
        },
      ]
    );
  };

  const handleSaveFood = async () => {
    if (!formData.name || !formData.price || !formData.category || !formData.restaurant) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    try {
      const url = editingFood
        ? `http://localhost:5000/api/food/${editingFood._id}`
        : 'http://localhost:5000/api/food';
      
      const method = editingFood ? 'PUT' : 'POST';
      
      await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          price: parseFloat(formData.price),
        }),
      });

      setModalVisible(false);
      fetchData();
    } catch (error) {
      Alert.alert('Error', 'Failed to save food item');
    }
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 1,
    });

    if (!result.canceled) {
      setFormData({ ...formData, image: result.assets[0].uri });
    }
  };

  const renderFoodItem = ({ item }) => {
    const restaurant = restaurants.find(r => r._id === item.restaurant);
    return (
      <View style={styles.foodCard}>
        <View style={styles.foodHeader}>
          <View style={styles.foodInfo}>
            <Text style={styles.foodName}>{item.name}</Text>
            <Text style={styles.foodCategory}>{item.category}</Text>
            <Text style={styles.foodRestaurant}>{restaurant?.name || 'Unknown Restaurant'}</Text>
          </View>
          <View style={styles.foodActions}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => handleEditFood(item)}
            >
              <Ionicons name="create" size={20} color="#2196f3" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => handleDeleteFood(item._id)}
            >
              <Ionicons name="trash" size={20} color="#f44336" />
            </TouchableOpacity>
          </View>
        </View>
        
        <View style={styles.foodDetails}>
          <Text style={styles.foodDescription} numberOfLines={2}>
            {item.description}
          </Text>
          <View style={styles.foodFooter}>
            <Text style={styles.foodPrice}>${item.price.toFixed(2)}</Text>
            <View style={[styles.availabilityBadge, item.isAvailable ? styles.available : styles.unavailable]}>
              <Text style={styles.availabilityText}>
                {item.isAvailable ? 'Available' : 'Unavailable'}
              </Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#e91e63" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Food Management</Text>
        <TouchableOpacity style={styles.addButton} onPress={handleAddFood}>
          <Ionicons name="add" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={foodItems}
        renderItem={renderFoodItem}
        keyExtractor={(item) => item._id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.foodList}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      />

      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingFood ? 'Edit Food Item' : 'Add Food Item'}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.form}>
              <View style={styles.formGroup}>
                <Text style={styles.label}>Food Name *</Text>
                <TextInput
                  style={styles.input}
                  value={formData.name}
                  onChangeText={(text) => setFormData({ ...formData, name: text })}
                  placeholder="Enter food name"
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Description</Text>
                <TextInput
                  style={styles.input}
                  value={formData.description}
                  onChangeText={(text) => setFormData({ ...formData, description: text })}
                  placeholder="Enter food description"
                  multiline
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Price *</Text>
                <TextInput
                  style={styles.input}
                  value={formData.price}
                  onChangeText={(text) => setFormData({ ...formData, price: text })}
                  placeholder="Enter price"
                  keyboardType="numeric"
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Category *</Text>
                <View style={styles.pickerContainer}>
                  <Picker
                    selectedValue={formData.category}
                    onValueChange={(value) => setFormData({ ...formData, category: value })}
                    style={styles.picker}
                  >
                    <Picker.Item label="Select a category" value="" />
                    {categories.map((category) => (
                      <Picker.Item key={category._id} label={category.name} value={category.name} />
                    ))}
                  </Picker>
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Restaurant *</Text>
                <View style={styles.pickerContainer}>
                  <Picker
                    selectedValue={formData.restaurant}
                    onValueChange={(value) => setFormData({ ...formData, restaurant: value })}
                    style={styles.picker}
                  >
                    <Picker.Item label="Select a restaurant" value="" />
                    {restaurants.map((restaurant) => (
                      <Picker.Item key={restaurant._id} label={restaurant.name} value={restaurant._id} />
                    ))}
                  </Picker>
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Availability</Text>
                <View style={styles.switchContainer}>
                  <TouchableOpacity
                    style={[styles.switchOption, formData.isAvailable && styles.switchActive]}
                    onPress={() => setFormData({ ...formData, isAvailable: true })}
                  >
                    <Text style={[styles.switchText, formData.isAvailable && styles.switchTextActive]}>
                      Available
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.switchOption, !formData.isAvailable && styles.switchActive]}
                    onPress={() => setFormData({ ...formData, isAvailable: false })}
                  >
                    <Text style={[styles.switchText, !formData.isAvailable && styles.switchTextActive]}>
                      Unavailable
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Food Image</Text>
                <TouchableOpacity style={styles.imageButton} onPress={pickImage}>
                  <Ionicons name="camera" size={20} color="#e91e63" />
                  <Text style={styles.imageButtonText}>
                    {formData.image ? 'Change Image' : 'Pick Image'}
                  </Text>
                </TouchableOpacity>
                {formData.image && (
                  <Text style={styles.imageSelectedText}>Image selected</Text>
                )}
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.button, styles.cancelButton]}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.button, styles.saveButton]}
                onPress={handleSaveFood}
              >
                <Text style={styles.saveButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#fff',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  addButton: {
    backgroundColor: '#e91e63',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  foodList: {
    padding: 20,
  },
  foodCard: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 15,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  foodHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  foodInfo: {
    flex: 1,
  },
  foodName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  foodCategory: {
    fontSize: 14,
    color: '#e91e63',
    marginBottom: 3,
  },
  foodRestaurant: {
    fontSize: 12,
    color: '#666',
  },
  foodActions: {
    flexDirection: 'row',
  },
  actionButton: {
    width: 35,
    height: 35,
    borderRadius: 17,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
  },
  foodDetails: {
    marginTop: 10,
  },
  foodDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
    lineHeight: 20,
  },
  foodFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  foodPrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#e91e63',
  },
  availabilityBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 15,
  },
  available: {
    backgroundColor: '#e8f5e8',
  },
  unavailable: {
    backgroundColor: '#ffebee',
  },
  availabilityText: {
    fontSize: 12,
    fontWeight: '500',
  },
  available: {
    color: '#4caf50',
  },
  unavailable: {
    color: '#f44336',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 10,
    width: '90%',
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  form: {
    padding: 20,
    maxHeight: 400,
  },
  formGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
  },
  picker: {
    height: 50,
  },
  switchContainer: {
    flexDirection: 'row',
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 4,
  },
  switchOption: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 6,
  },
  switchActive: {
    backgroundColor: '#e91e63',
  },
  switchText: {
    fontSize: 14,
    color: '#666',
  },
  switchTextActive: {
    color: '#fff',
  },
  imageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e91e63',
    borderRadius: 8,
    padding: 12,
  },
  imageButtonText: {
    color: '#e91e63',
    fontSize: 16,
    marginLeft: 10,
  },
  imageSelectedText: {
    fontSize: 12,
    color: '#4caf50',
    marginTop: 5,
  },
  modalActions: {
    flexDirection: 'row',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  button: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#f5f5f5',
    marginRight: 10,
  },
  cancelButtonText: {
    color: '#666',
    fontSize: 16,
    fontWeight: '500',
  },
  saveButton: {
    backgroundColor: '#e91e63',
    marginLeft: 10,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },
});

export default FoodManagement;
