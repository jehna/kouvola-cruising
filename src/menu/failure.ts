export type Failure = 'graphics' | 'loading' | 'contextLost' | 'running'

const explanations: Record<Failure, string> = {
  graphics: 'Selaimesi ei pysty piirtämään pelin 3D-grafiikkaa. Päivitä selain, laita laitteistokiihdytys päälle tai kokeile toista laitetta.',
  loading: 'Radan lataaminen ei onnistunut. Tarkista verkkoyhteys ja lataa sivu uudelleen.',
  contextLost: 'Laitteen grafiikkamuisti loppui tai näytönohjain nollautui. Lataa sivu uudelleen, niin pääset takaisin rattiin.',
  running: 'Pelissä tapahtui virhe. Lataa sivu uudelleen, niin pääset takaisin rattiin.',
}

export function showFailure(failure: Failure) {
  document.getElementById('failure-reason')!.textContent = explanations[failure]
  document.getElementById('failure')!.hidden = false
}
