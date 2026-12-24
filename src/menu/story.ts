const story = () => document.getElementById('story') as HTMLDialogElement

export const isReadingStory = () => story().open
export const closeStory = () => story().close()

export function offerStory() {
  document.querySelectorAll('[data-story]').forEach((opener) => opener.addEventListener('click', () => story().showModal()))
}
