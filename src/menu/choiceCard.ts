type Choice = { address: string; picture: string; title: string; detail: string; isChosen: boolean }

export function createChoiceCard({ address, picture, title, detail, isChosen }: Choice) {
  const card = document.createElement('a')
  const image = document.createElement('img')
  const [name, description] = [document.createElement('strong'), document.createElement('span')]
  card.href = address
  if (isChosen) card.setAttribute('aria-current', 'true')
  Object.assign(image, { src: `${import.meta.env.BASE_URL}${picture}`, alt: '' })
  name.textContent = title
  description.textContent = detail
  card.append(image, name, description)
  card.addEventListener('click', (event) => {
    if (isChosen) event.preventDefault()
  })
  return card
}
