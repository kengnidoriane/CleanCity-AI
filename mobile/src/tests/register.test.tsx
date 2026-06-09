import React from 'react'
import { render, fireEvent, waitFor } from '@testing-library/react-native'
import RegisterScreen from '../screens/RegisterScreen'
import * as authApi from '../api/auth'
import * as citiesApi from '../api/cities'
import * as authStore from '../store/authStore'

jest.mock('../api/auth')
jest.mock('../api/cities')
jest.mock('../store/authStore')

const mockSetAuth = jest.fn()
jest.spyOn(authStore, 'useAuthStore').mockImplementation((selector) =>
  selector({ setAuth: mockSetAuth } as unknown as Parameters<typeof selector>[0])
)

const VALID_CITY_ID = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d'
const CITIES = [{ id: VALID_CITY_ID, name: 'Dakar', country: 'Senegal' }]

// Valid by both mobile and backend rules: min 8 chars, one uppercase, one number
const VALID_PASSWORD = 'Password123'

beforeEach(() => {
  jest.clearAllMocks()
  jest.spyOn(citiesApi, 'getCities').mockResolvedValue(CITIES)
})

/** Fill the form with valid values and pick the seeded city. */
async function fillValidForm(getByTestId: ReturnType<typeof render>['getByTestId']) {
  fireEvent.changeText(getByTestId('input-name'), 'Alice')
  fireEvent.changeText(getByTestId('input-phone'), '+221770000000')
  fireEvent.changeText(getByTestId('input-password'), VALID_PASSWORD)

  // Wait for the async city list, then select via the picker
  const picker = await waitFor(() => getByTestId('btn-city-picker'))
  fireEvent.press(picker)
  fireEvent.press(getByTestId(`city-option-${VALID_CITY_ID}`))
}

describe('RegisterScreen — US-C01 citizen registration', () => {
  it('renders all required fields', () => {
    const { getByTestId } = render(<RegisterScreen />)
    expect(getByTestId('input-name')).toBeTruthy()
    expect(getByTestId('input-phone')).toBeTruthy()
    expect(getByTestId('input-password')).toBeTruthy()
    expect(getByTestId('btn-register')).toBeTruthy()
  })

  it('shows validation errors when submitting empty form', async () => {
    const { getByTestId, findByText } = render(<RegisterScreen />)
    fireEvent.press(getByTestId('btn-register'))
    expect(await findByText('Name must be at least 2 characters')).toBeTruthy()
    expect(await findByText('Invalid phone number format')).toBeTruthy()
    expect(await findByText('Password must be at least 8 characters')).toBeTruthy()
  })

  it('calls registerCitizen and setAuth on valid submission', async () => {
    const mockResponse = {
      token: 'jwt-token',
      user: { id: 'user-1', name: 'Alice', phone: '+221770000000', role: 'CITIZEN', cityId: VALID_CITY_ID },
    }
    jest.spyOn(authApi, 'registerCitizen').mockResolvedValue(mockResponse)

    const onSuccess = jest.fn()
    const { getByTestId } = render(<RegisterScreen onSuccess={onSuccess} />)

    await fillValidForm(getByTestId)
    fireEvent.press(getByTestId('btn-register'))

    await waitFor(() => {
      expect(authApi.registerCitizen).toHaveBeenCalledWith({
        name: 'Alice',
        phone: '+221770000000',
        password: VALID_PASSWORD,
        cityId: VALID_CITY_ID,
      })
      expect(mockSetAuth).toHaveBeenCalledWith('jwt-token', mockResponse.user)
      expect(onSuccess).toHaveBeenCalled()
    })
  })

  it('shows error message when registration fails', async () => {
    jest.spyOn(authApi, 'registerCitizen').mockRejectedValue({
      response: { data: { message: 'Phone number already exists' } },
    })

    const { getByTestId, findByText } = render(<RegisterScreen />)
    await fillValidForm(getByTestId)
    fireEvent.press(getByTestId('btn-register'))

    expect(await findByText('Phone number already exists')).toBeTruthy()
  })

  it('navigates to login when sign in link is pressed', () => {
    const onLoginPress = jest.fn()
    const { getByTestId } = render(<RegisterScreen onLoginPress={onLoginPress} />)
    fireEvent.press(getByTestId('btn-go-login'))
    expect(onLoginPress).toHaveBeenCalled()
  })
})
