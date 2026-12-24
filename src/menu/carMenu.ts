import { addressOf } from '../address'
import { cars, chosenCar, rememberCar, type CarEntry } from '../cars'
import { createChoiceCard } from './choiceCard'

function createCarCard(car: CarEntry) {
  const card = createChoiceCard({
    address: addressOf({ car }), picture: `cars/${car.name}.jpg`, title: car.title, detail: car.description, isChosen: car === chosenCar,
  })
  card.addEventListener('click', () => rememberCar(car))
  return card
}

export function presentCars() {
  document.getElementById('cars')!.append(...cars.map(createCarCard))
}
