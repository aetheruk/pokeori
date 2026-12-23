import styles from './game-startup.module.css'

// The existing overworld Ditto, trimmed and inlined so it can dance before
// the artwork cache, image optimizer, or any separate image request is ready.
const DITTO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAYCAYAAACbU/80AAAACXBIWXMAAAsSAAALEgHS3X78AAAAxklEQVRIidWW2w2DMAxFM9odoaP0s2N4FD4ZhxG6gRFIlsglboC0dbB0fhJiH/KApFQPXQCQwQ8V+o3m0CgBXZDXsDLKlMEFud/GtYhoqAAo8TS8M6yAYe2e6K0EtDT1LMCFPK4shYYIgI6Pt/nOwgLukiBKAM4xej5khRPUCvILWB53c6JXAaFj1kq/AhbW4CUo/GSKnMiTB6IEUBnwK3Z7QKIEEh2bf7H9NGu0gMWhTfSFKXd/ShotkLbx4ZJ5iNolthuBGUfHxQTNg7JQAAAAAElFTkSuQmCC'
// Shared by the launch splash and ordinary pending screens. The artwork
// itself never manages navigation, readiness, expiry, or retries.
export function DittoLoadingArtwork() {
  return (
    <>
      <div className={styles.stage} aria-hidden="true">
        <span className={styles.shadow} />
        {/* biome-ignore lint/performance/noImgElement: tiny inline artwork must not depend on a network request. */}
        <img className={styles.ditto} src={DITTO} width={96} height={72} alt="" />
      </div>
      <span className={styles.chip}>Loading</span>
    </>
  )
}
