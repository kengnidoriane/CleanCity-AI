import React, { useState, useEffect } from 'react'
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native'
import { useForm, Controller } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { registerCitizen } from '../api/auth'
import { getCities, type City } from '../api/cities'
import { useAuthStore } from '../store/authStore'

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  // Mirrors the backend rule: optional leading +, then 8–15 digits, no spaces.
  // Spaces are stripped on input (see the phone field), so plain validation is safe here.
  phone: z.string().regex(/^\+?[1-9]\d{7,14}$/, 'Invalid phone number format'),
  // Mirrors the backend rule: min 8 chars, at least one uppercase and one number
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  cityId: z.string().uuid('Please select a city'),
})

type RegisterForm = z.infer<typeof registerSchema>

interface Props {
  onSuccess?: () => void
  onLoginPress?: () => void
}

export default function RegisterScreen({ onSuccess, onLoginPress }: Props) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [cities, setCities] = useState<City[]>([])
  const [loadingCities, setLoadingCities] = useState(true)
  const [cityPickerOpen, setCityPickerOpen] = useState(false)
  const setAuth = useAuthStore((s) => s.setAuth)

  const { control, handleSubmit, setValue, watch, formState: { errors } } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', phone: '', password: '', cityId: '' },
  })

  const selectedCityId = watch('cityId')
  const selectedCity = cities.find(c => c.id === selectedCityId)

  useEffect(() => {
    getCities()
      .then(setCities)
      .catch(() => setErrorMessage('Failed to load cities. Please check your connection.'))
      .finally(() => setLoadingCities(false))
  }, [])

  const onSubmit = async (data: RegisterForm) => {
    setIsSubmitting(true)
    setErrorMessage(null)
    try {
      const res = await registerCitizen(data)
      await setAuth(res.token, res.user)
      onSuccess?.()
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        'Registration failed. Please try again.'
      setErrorMessage(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Create Account</Text>
        <Text style={styles.subtitle}>Join Clean City AI</Text>

        {/* Name */}
        <View style={styles.field}>
          <Text style={styles.label}>Full Name</Text>
          <Controller
            control={control}
            name="name"
            render={({ field: { onChange, value } }) => (
              <TextInput
                style={[styles.input, errors.name && styles.inputError]}
                placeholder="Your full name"
                value={value}
                onChangeText={onChange}
                autoCapitalize="words"
                testID="input-name"
              />
            )}
          />
          {errors.name && <Text style={styles.error}>{errors.name.message}</Text>}
        </View>

        {/* Phone */}
        <View style={styles.field}>
          <Text style={styles.label}>Phone Number</Text>
          <Controller
            control={control}
            name="phone"
            render={({ field: { onChange, value } }) => (
              <TextInput
                style={[styles.input, errors.phone && styles.inputError]}
                placeholder="+221770000000"
                value={value}
                onChangeText={(text) => onChange(text.replace(/\s/g, ''))}
                keyboardType="phone-pad"
                testID="input-phone"
              />
            )}
          />
          {errors.phone && <Text style={styles.error}>{errors.phone.message}</Text>}
        </View>

        {/* Password */}
        <View style={styles.field}>
          <Text style={styles.label}>Password</Text>
          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, value } }) => (
              <TextInput
                style={[styles.input, errors.password && styles.inputError]}
                placeholder="At least 6 characters"
                value={value}
                onChangeText={onChange}
                secureTextEntry
                testID="input-password"
              />
            )}
          />
          {errors.password && <Text style={styles.error}>{errors.password.message}</Text>}
        </View>

        {/* City picker */}
        <View style={styles.field}>
          <Text style={styles.label}>City</Text>
          {loadingCities ? (
            <View style={styles.loadingCity}>
              <ActivityIndicator size="small" color="#16a34a" />
              <Text style={styles.loadingCityText}>Loading cities...</Text>
            </View>
          ) : (
            <>
              <TouchableOpacity
                style={[styles.input, styles.picker, errors.cityId && styles.inputError]}
                onPress={() => setCityPickerOpen(!cityPickerOpen)}
                testID="btn-city-picker"
              >
                <Text style={selectedCity ? styles.pickerSelected : styles.pickerPlaceholder}>
                  {selectedCity ? `${selectedCity.name}, ${selectedCity.country}` : 'Select your city'}
                </Text>
                <Text style={styles.pickerArrow}>{cityPickerOpen ? '▲' : '▼'}</Text>
              </TouchableOpacity>

              {cityPickerOpen && (
                <View style={styles.dropdown}>
                  {cities.map(city => (
                    <TouchableOpacity
                      key={city.id}
                      style={[
                        styles.dropdownItem,
                        city.id === selectedCityId && styles.dropdownItemSelected,
                      ]}
                      onPress={() => {
                        setValue('cityId', city.id, { shouldValidate: true })
                        setCityPickerOpen(false)
                      }}
                      testID={`city-option-${city.id}`}
                    >
                      <Text style={[
                        styles.dropdownItemText,
                        city.id === selectedCityId && styles.dropdownItemTextSelected,
                      ]}>
                        {city.name}
                      </Text>
                      <Text style={styles.dropdownItemCountry}>{city.country}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </>
          )}
          {errors.cityId && <Text style={styles.error}>{errors.cityId.message}</Text>}
        </View>

        {/* API error message */}
        {errorMessage && (
          <Text style={styles.apiError} testID="error-message">{errorMessage}</Text>
        )}

        {/* Submit */}
        <TouchableOpacity
          style={[styles.button, isSubmitting && styles.buttonDisabled]}
          onPress={handleSubmit(onSubmit)}
          disabled={isSubmitting}
          testID="btn-register"
        >
          {isSubmitting
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.buttonText}>Create Account</Text>
          }
        </TouchableOpacity>

        {/* Login link */}
        <TouchableOpacity onPress={onLoginPress} style={styles.loginLink} testID="btn-go-login">
          <Text style={styles.loginText}>
            Already have an account? <Text style={styles.loginTextBold}>Sign in</Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#fff' },
  container: { flexGrow: 1, padding: 24, justifyContent: 'center' },
  title: { fontSize: 28, fontWeight: '700', color: '#1a1a1a', marginBottom: 4 },
  subtitle: { fontSize: 16, color: '#666', marginBottom: 32 },
  field: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', color: '#333', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    backgroundColor: '#fafafa',
  },
  inputError: { borderColor: '#e53e3e' },
  error: { color: '#e53e3e', fontSize: 12, marginTop: 4 },
  apiError: {
    color: '#e53e3e',
    fontSize: 14,
    marginBottom: 12,
    textAlign: 'center',
    backgroundColor: '#fff5f5',
    padding: 10,
    borderRadius: 8,
  },
  picker: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pickerPlaceholder: { fontSize: 16, color: '#999' },
  pickerSelected: { fontSize: 16, color: '#1a1a1a' },
  pickerArrow: { fontSize: 12, color: '#666' },
  loadingCity: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    backgroundColor: '#fafafa',
    gap: 8,
  },
  loadingCityText: { fontSize: 14, color: '#999' },
  dropdown: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    backgroundColor: '#fff',
    marginTop: 4,
    maxHeight: 200,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
  },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  dropdownItemSelected: { backgroundColor: '#f0fdf4' },
  dropdownItemText: { fontSize: 15, color: '#1a1a1a', fontWeight: '500' },
  dropdownItemTextSelected: { color: '#16a34a', fontWeight: '700' },
  dropdownItemCountry: { fontSize: 12, color: '#999' },
  button: {
    backgroundColor: '#16a34a',
    borderRadius: 10,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  loginLink: { marginTop: 20, alignItems: 'center' },
  loginText: { color: '#666', fontSize: 14 },
  loginTextBold: { color: '#16a34a', fontWeight: '700' },
})
