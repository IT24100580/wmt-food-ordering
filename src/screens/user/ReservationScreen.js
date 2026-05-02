import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useAuth } from '../../context/AuthContext';

const ReservationScreen = ({ route, navigation }) => {
  const { restaurantId } = route.params || {};
  const [restaurant, setRestaurant] = useState(null);
  const [date, setDate] = useState(new Date());
  const [time, setTime] = useState(new Date());
  const [guests, setGuests] = useState(2);
  const [specialRequests, setSpecialRequests] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [loading, setLoading] = useState(false);
  const [availableSlots, setAvailableSlots] = useState([]);
  const { user } = useAuth();

  useEffect(() => {
    if (restaurantId) {
      fetchRestaurantDetails();
    }
  }, [restaurantId]);

  useEffect(() => {
    if (restaurantId && date) {
      fetchAvailableSlots();
    }
  }, [restaurantId, date]);

  const fetchRestaurantDetails = async () => {
    try {
      const response = await fetch(`http://localhost:5000/api/restaurants/${restaurantId}`);
      const data = await response.json();
      setRestaurant(data);
    } catch (error) {
      console.error('Error fetching restaurant details:', error);
    }
  };

  const fetchAvailableSlots = async () => {
    try {
      const response = await fetch(
        `http://localhost:5000/api/reservations/available-slots?restaurantId=${restaurantId}&date=${date.toISOString()}`
      );
      const data = await response.json();
      setAvailableSlots(data);
    } catch (error) {
      console.error('Error fetching available slots:', error);
    }
  };

  const handleDateChange = (event, selectedDate) => {
    setShowDatePicker(false);
    if (selectedDate) {
      setDate(selectedDate);
    }
  };

  const handleTimeChange = (event, selectedTime) => {
    setShowTimePicker(false);
    if (selectedTime) {
      setTime(selectedTime);
    }
  };

  const handleReservation = async () => {
    if (!restaurant) {
      Alert.alert('Error', 'Restaurant information not available');
      return;
    }

    if (guests < 1 || guests > 10) {
      Alert.alert('Invalid Guests', 'Number of guests must be between 1 and 10');
      return;
    }

    setLoading(true);
    try {
      const reservationData = {
        restaurant: restaurantId,
        user: user._id,
        date: date.toISOString(),
        time: time.toISOString(),
        guests,
        specialRequests,
      };

      const response = await fetch('http://localhost:5000/api/reservations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(reservationData),
      });

      if (response.ok) {
        Alert.alert(
          'Reservation Confirmed!',
          `Your table for ${guests} guests has been reserved at ${restaurant.name} on ${date.toLocaleDateString()} at ${time.toLocaleTimeString()}`,
          [{ text: 'OK', onPress: () => navigation.goBack() }]
        );
      } else {
        const errorData = await response.json();
        Alert.alert('Reservation Failed', errorData.message || 'Unable to make reservation');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to make reservation. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const renderTimeSlot = (slot) => (
    <TouchableOpacity
      key={slot.time}
      style={[
        styles.timeSlot,
        !slot.available && styles.timeSlotDisabled,
        time.toLocaleTimeString() === slot.time && styles.timeSlotSelected,
      ]}
      onPress={() => {
        if (slot.available) {
          const [hours, minutes] = slot.time.split(':');
          const newTime = new Date();
          newTime.setHours(parseInt(hours));
          newTime.setMinutes(parseInt(minutes));
          setTime(newTime);
        }
      }}
      disabled={!slot.available}
    >
      <Text style={[
        styles.timeSlotText,
        !slot.available && styles.timeSlotTextDisabled,
        time.toLocaleTimeString() === slot.time && styles.timeSlotTextSelected,
      ]}>
        {slot.time}
      </Text>
    </TouchableOpacity>
  );

  if (!restaurant) {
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
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Table Reservation</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView style={styles.content}>
        <View style={styles.restaurantCard}>
          <Text style={styles.restaurantName}>{restaurant.name}</Text>
          <Text style={styles.restaurantCuisine}>{restaurant.cuisine}</Text>
          <Text style={styles.restaurantAddress}>{restaurant.address}</Text>
        </View>

        <View style={styles.formSection}>
          <Text style={styles.sectionTitle}>Reservation Details</Text>

          <View style={styles.formRow}>
            <Text style={styles.label}>Date</Text>
            <TouchableOpacity
              style={styles.dateButton}
              onPress={() => setShowDatePicker(true)}
            >
              <Text style={styles.dateText}>{date.toLocaleDateString()}</Text>
              <Ionicons name="calendar" size={20} color="#e91e63" />
            </TouchableOpacity>
          </View>

          <View style={styles.formRow}>
            <Text style={styles.label}>Time</Text>
            <TouchableOpacity
              style={styles.dateButton}
              onPress={() => setShowTimePicker(true)}
            >
              <Text style={styles.dateText}>{time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
              <Ionicons name="time" size={20} color="#e91e63" />
            </TouchableOpacity>
          </View>

          <View style={styles.formRow}>
            <Text style={styles.label}>Number of Guests</Text>
            <View style={styles.guestSelector}>
              <TouchableOpacity
                style={styles.guestButton}
                onPress={() => setGuests(Math.max(1, guests - 1))}
              >
                <Ionicons name="remove" size={20} color="#e91e63" />
              </TouchableOpacity>
              <Text style={styles.guestCount}>{guests}</Text>
              <TouchableOpacity
                style={styles.guestButton}
                onPress={() => setGuests(Math.min(10, guests + 1))}
              >
                <Ionicons name="add" size={20} color="#e91e63" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.formRow}>
            <Text style={styles.label}>Special Requests</Text>
            <TextInput
              style={styles.specialRequestsInput}
              placeholder="Any special dietary requirements or preferences?"
              value={specialRequests}
              onChangeText={setSpecialRequests}
              multiline
            />
          </View>
        </View>

        <View style={styles.timeSlotsSection}>
          <Text style={styles.sectionTitle}>Available Time Slots</Text>
          <View style={styles.timeSlotsGrid}>
            {availableSlots.map(renderTimeSlot)}
          </View>
        </View>

        <TouchableOpacity
          style={[styles.reserveButton, loading && styles.buttonDisabled]}
          onPress={handleReservation}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.reserveButtonText}>Make Reservation</Text>
          )}
        </TouchableOpacity>
      </ScrollView>

      {showDatePicker && (
        <DateTimePicker
          value={date}
          mode="date"
          display="default"
          minimumDate={new Date()}
          onChange={handleDateChange}
        />
      )}

      {showTimePicker && (
        <DateTimePicker
          value={time}
          mode="time"
          display="default"
          onChange={handleTimeChange}
        />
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#fff',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  restaurantCard: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 10,
    marginBottom: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  restaurantName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  restaurantCuisine: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
  },
  restaurantAddress: {
    fontSize: 12,
    color: '#999',
  },
  formSection: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 10,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 20,
  },
  formRow: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 10,
  },
  dateButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 15,
  },
  dateText: {
    fontSize: 16,
    color: '#333',
  },
  guestSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  guestCount: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginHorizontal: 20,
  },
  specialRequestsInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 15,
    fontSize: 16,
    minHeight: 80,
  },
  timeSlotsSection: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 10,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  timeSlotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  timeSlot: {
    width: '30%',
    paddingVertical: 10,
    paddingHorizontal: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    alignItems: 'center',
    marginBottom: 10,
  },
  timeSlotDisabled: {
    backgroundColor: '#f5f5f5',
    borderColor: '#ccc',
  },
  timeSlotSelected: {
    backgroundColor: '#e91e63',
    borderColor: '#e91e63',
  },
  timeSlotText: {
    fontSize: 14,
    color: '#333',
  },
  timeSlotTextDisabled: {
    color: '#ccc',
  },
  timeSlotTextSelected: {
    color: '#fff',
  },
  reserveButton: {
    backgroundColor: '#e91e63',
    paddingVertical: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 20,
  },
  buttonDisabled: {
    backgroundColor: '#ccc',
  },
  reserveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default ReservationScreen;
