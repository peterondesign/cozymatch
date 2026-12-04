import cafeSceneBg from '../assets/cafe-scene-bg.png'

export function CafeSceneCard() {
  return (
    <article className="cozy-ui-screen-card cozy-ui-scene-view-card" aria-label="Café Exterior Scene">
      <div className="cozy-ui-scene-view-container">
        <img
          src={cafeSceneBg}
          alt="Cozy Matcha Café at dusk in the park"
          className="cozy-ui-scene-view-bg"
        />

        {/* Ambient Overlay Vignette & Lighting */}
        <div className="cozy-ui-scene-view-vignette" aria-hidden="true" />

        {/* Scene HUD Badge */}
        <div className="cozy-ui-scene-hud-tag" aria-label="Location: Park Promenade">
          <span className="cozy-ui-scene-hud-dot" />
          <span>Evening Park • Matcha Café</span>
        </div>
      </div>
    </article>
  )
}
