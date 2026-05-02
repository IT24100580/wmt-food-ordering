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
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

const OrderManagement = ({ navigation }) => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [activeTab, setActiveTab] = useState('all'); // 'all', 'pending', 'confirmed', 'preparing', 'ready', 'delivering', 'completed', 'cancelled'

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/orders');
      const data = await response.json();
      setOrders(data);
    } catch (error) {
      console.error('Error fetching orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchOrders();
    setRefreshing(false);
  };

  const handleStatusUpdate = async (orderId, newStatus) => {
    try {
      await fetch(`http://localhost:5000/api/orders/${orderId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus }),
      });
      fetchOrders();
    } catch (error) {
      Alert.alert('Error', 'Failed to update order status');
    }
  };

  const handleViewOrder = (order) => {
    setSelectedOrder(order);
    setModalVisible(true);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending': return '#ff9800';
      case 'confirmed': return '#2196f3';
      case 'preparing': return '#9c27b0';
      case 'ready': return '#4caf50';
      case 'delivering': return '#00bcd4';
      case 'completed': return '#4caf50';
      case 'cancelled': return '#f44336';
      default: return '#666';
    }
  };

  const filteredOrders = orders.filter(order => {
    if (activeTab === 'all') return true;
    return order.status === activeTab;
  });

  const getNextStatus = (currentStatus) => {
    const statusFlow = {
      'pending': 'confirmed',
      'confirmed': 'preparing',
      'preparing': 'ready',
      'ready': 'delivering',
      'delivering': 'completed',
    };
    return statusFlow[currentStatus];
  };

  const renderOrder = ({ item }) => (
    <View style={styles.orderCard}>
      <View style={styles.orderHeader}>
        <View>
          <Text style={styles.orderId}>Order #{item._id.slice(-8)}</Text>
          <Text style={styles.orderDate}>
            {new Date(item.createdAt).toLocaleDateString()} {new Date(item.createdAt).toLocaleTimeString()}
          </Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) }]}>
          <Text style={styles.statusText}>{item.status.charAt(0).toUpperCase() + item.status.slice(1)}</Text>
        </View>
      </View>
      
      <View style={styles.orderContent}>
        <Text style={styles.customerName}>{item.user?.name || 'Customer'}</Text>
        <Text style={styles.restaurantName}>{item.restaurant?.name || 'Restaurant'}</Text>
        <Text style={styles.orderTotal}>${item.totalPrice.toFixed(2)}</Text>
        <Text style={styles.orderType}>
          {item.orderType === 'delivery' ? '🚚 Delivery' : '🏃 Pickup'}
        </Text>
      </View>

      <View style={styles.orderFooter}>
        <TouchableOpacity
          style={styles.viewButton}
          onPress={() => handleViewOrder(item)}
        >
          <Text style={styles.viewButtonText}>View Details</Text>
        </TouchableOpacity>
        {getNextStatus(item.status) && (
          <TouchableOpacity
            style={styles.updateButton}
            onPress={() => handleStatusUpdate(item._id, getNextStatus(item.status))}
          >
            <Text style={styles.updateButtonText}>
              Mark as {getNextStatus(item.status)}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const renderOrderItem = (item, index) => (
    <View key={index} style={styles.orderItem}>
      <View style={styles.itemHeader}>
        <Text style={styles.itemName}>{item.food?.name || 'Food Item'}</Text>
        <Text style={styles.itemQuantity}>x{item.quantity}</Text>
      </View>
      <Text style={styles.itemPrice}>${(item.price * item.quantity).toFixed(2)}</Text>
    </View>
  );

  const renderTab = (tabName, count) => (
    <TouchableOpacity
      style={[styles.tab, activeTab === tabName && styles.activeTab]}
      onPress={() => setActiveTab(tabName)}
    >
      <Text style={[styles.tabText, activeTab === tabName && styles.activeTabText]}>
        {tabName.charAt(0).toUpperCase() + tabName.slice(1)} ({count})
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

  const statusCounts = {
    all: orders.length,
    pending: orders.filter(o => o.status === 'pending').length,
    confirmed: orders.filter(o => o.status === 'confirmed').length,
    preparing: orders.filter(o => o.status === 'preparing').length,
    ready: orders.filter(o => o.status === 'ready').length,
    delivering: orders.filter(o => o.status === 'delivering').length,
    completed: orders.filter(o => o.status === 'completed').length,
    cancelled: orders.filter(o => o.status === 'cancelled').length,
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Order Management</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsContainer}>
        {Object.keys(statusCounts).map(renderTab)}
      </ScrollView>

      <FlatList
        data={filteredOrders}
        renderItem={renderOrder}
        keyExtractor={(item) => item._id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.ordersList}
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
              <Text style={styles.modalTitle}>Order Details</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            {selectedOrder && (
              <ScrollView style={styles.modalBody}>
                <View style={styles.detailSection}>
                  <Text style={styles.detailTitle}>Order Information</Text>
                  <Text style={styles.detailText}>Order ID: #{selectedOrder._id.slice(-8)}</Text>
                  <Text style={styles.detailText}>Date: {new Date(selectedOrder.createdAt).toLocaleDateString()}</Text>
                  <Text style={styles.detailText}>Time: {new Date(selectedOrder.createdAt).toLocaleTimeString()}</Text>
                  <Text style={styles.detailText}>Status: {selectedOrder.status}</Text>
                  <Text style={styles.detailText}>Type: {selectedOrder.orderType}</Text>
                </View>

                <View style={styles.detailSection}>
                  <Text style={styles.detailTitle}>Customer Information</Text>
                  <Text style={styles.detailText}>Name: {selectedOrder.user?.name || 'N/A'}</Text>
                  <Text style={styles.detailText}>Email: {selectedOrder.user?.email || 'N/A'}</Text>
                  <Text style={styles.detailText}>Phone: {selectedOrder.user?.phone || 'N/A'}</Text>
                </View>

                <View style={styles.detailSection}>
                  <Text style={styles.detailTitle}>Restaurant Information</Text>
                  <Text style={styles.detailText}>Name: {selectedOrder.restaurant?.name || 'N/A'}</Text>
                  <Text style={styles.detailText}>Phone: {selectedOrder.restaurant?.phone || 'N/A'}</Text>
                  <Text style={styles.detailText}>Address: {selectedOrder.restaurant?.address || 'N/A'}</Text>
                </View>

                {selectedOrder.deliveryAddress && (
                  <View style={styles.detailSection}>
                    <Text style={styles.detailTitle}>Delivery Address</Text>
                    <Text style={styles.detailText}>{selectedOrder.deliveryAddress}</Text>
                  </View>
                )}

                <View style={styles.detailSection}>
                  <Text style={styles.detailTitle}>Order Items</Text>
                  {selectedOrder.items?.map(renderOrderItem)}
                </View>

                <View style={styles.detailSection}>
                  <Text style={styles.detailTitle}>Order Summary</Text>
                  <Text style={styles.summaryText}>Subtotal: ${selectedOrder.totalPrice.toFixed(2)}</Text>
                  <Text style={styles.summaryText}>Delivery Fee: $2.99</Text>
                  <Text style={styles.summaryText}>Tax: ${(selectedOrder.totalPrice * 0.08).toFixed(2)}</Text>
                  <Text style={styles.summaryTotal}>Total: ${(selectedOrder.totalPrice + 2.99 + (selectedOrder.totalPrice * 0.08)).toFixed(2)}</Text>
                </View>

                {selectedOrder.specialInstructions && (
                  <View style={styles.detailSection}>
                    <Text style={styles.detailTitle}>Special Instructions</Text>
                    <Text style={styles.detailText}>{selectedOrder.specialInstructions}</Text>
                  </View>
                )}
              </ScrollView>
            )}

            <View style={styles.modalActions}>
              {getNextStatus(selectedOrder?.status) && (
                <TouchableOpacity
                  style={[styles.button, styles.updateButton]}
                  onPress={() => {
                    handleStatusUpdate(selectedOrder._id, getNextStatus(selectedOrder.status));
                    setModalVisible(false);
                  }}
                >
                  <Text style={styles.updateButtonText}>
                    Mark as {getNextStatus(selectedOrder.status)}
                  </Text>
                </TouchableOpacity>
              )}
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
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#fff',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  tabsContainer: {
    backgroundColor: '#fff',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  tab: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    marginHorizontal: 5,
    borderRadius: 20,
    backgroundColor: '#f5f5f5',
  },
  activeTab: {
    backgroundColor: '#e91e63',
  },
  tabText: {
    fontSize: 14,
    color: '#666',
  },
  activeTabText: {
    color: '#fff',
  },
  ordersList: {
    padding: 20,
  },
  orderCard: {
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
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  orderId: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  orderDate: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 15,
  },
  statusText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
  },
  orderContent: {
    marginBottom: 10,
  },
  customerName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 3,
  },
  restaurantName: {
    fontSize: 14,
    color: '#666',
    marginBottom: 3,
  },
  orderTotal: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#e91e63',
    marginBottom: 3,
  },
  orderType: {
    fontSize: 14,
    color: '#666',
  },
  orderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  viewButton: {
    borderWidth: 1,
    borderColor: '#e91e63',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 15,
  },
  viewButtonText: {
    color: '#e91e63',
    fontSize: 12,
    fontWeight: '500',
  },
  updateButton: {
    backgroundColor: '#e91e63',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 15,
  },
  updateButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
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
  modalBody: {
    padding: 20,
    maxHeight: 500,
  },
  detailSection: {
    marginBottom: 20,
  },
  detailTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  detailText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
  },
  orderItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  itemHeader: {
    flex: 1,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
  },
  itemQuantity: {
    fontSize: 12,
    color: '#666',
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#e91e63',
  },
  summaryText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
  },
  summaryTotal: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  modalActions: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  button: {
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
});

export default OrderManagement;
