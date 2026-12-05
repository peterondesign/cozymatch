# Character System

A procedurally generated character system built entirely from code using Three.js geometry, shaders, and canvas-made textures - no 3D models required.

## Overview

The character system creates five unique personalities with:
- **Procedural Geometry**: Spheres, cylinders, cones, capsules, and boxes compose all character parts
- **Canvas Textures**: Eyes and accessories rendered as procedural canvas textures
- **Material Themes**: "Clay" (grayscale) and "Color" (warm palette) visual styles
- **Animation System**: Walk cycles in 8 directions, wave animations, and sit poses
- **Performance**: Optimized with soft shadows, selective depth of field, and efficient geometry reuse

## Architecture

### Files

- **CharactersPage.tsx** - Main page component with look toggle (Clay/Color)
- **CharacterScene.tsx** - 3D WebGL scene setup with camera, lighting, and effects
- **character-props.tsx** - Character component with procedural body, head, hair, and accessories
- **character-look.tsx** - Material definitions and canvas texture generation
- **character-geometry.ts** - Geometry factory functions and character profiles
- **character-animations.ts** - Animation clips and state management system
- **characters.css** - Page styling

## Character Profiles

Each character has distinct features:

1. **Woman (Brown Hair)** - Long hair, natural proportions
2. **Man (Glasses)** - Short hair, wears glasses
3. **Woman (Hoodie)** - Short hair, wears hat accessory
4. **Man (Beard & Sunglasses)** - Larger build, wears glasses
5. **Woman (Bun)** - Bun hairstyle, wears earrings

## Animation States

Characters support these animation states:

- **idle** - Subtle sway, standing still
- **walk-n/ne/e/se/s/sw/w/nw** - Walk cycles in 8 compass directions with arm swinging
- **wave** - Friendly wave with raised arm
- **sit** - Crouching down pose (ready for bench animations)

Animation transitions use smooth fade in/out with 0.4 second duration.

## Procedural Geometry

Characters are built from simple Three.js primitives:

- Head, Body, Eyes: Spheres
- Limbs: Capsules  
- Base: Cylinder and boxes for shoes
- Hair: Spheres, cones, and capsules (varies by style)
- Accessories: Torus (glasses), cone (hat), spheres (earrings)

## Materials & Textures

### Clay Theme
Grayscale palette with neutral lighting:
- Skin: Medium gray (#9d9d9d)
- Body: Darker gray (#8c8c8c)
- Hair: Muted gray tones
- Lighting: Cool white key light

### Color Theme  
Warm, cozy palette:
- Skin: Warm tan (#f5ede0)
- Body: Warm brown (#a89968)
- Hair: Rich brown tones
- Lighting: Warm golden key light

### Canvas Textures
- **Eyes**: Procedurally drawn circles on background
- **Glasses**: Frame outline with glass colors

## Rendering Pipeline

1. **Environment** - Soft box lighting with Lightformers (top key light, fill lights on sides)
2. **Shadows** - Soft-mapped directional shadows for dimension
3. **Post-Processing**:
   - **N8AO** - Screen-space ambient occlusion for depth
   - **Depth of Field** - Selective blur for focus (subtle in character view)
   - **Bloom** - Glow effect (stronger in color theme)
   - **SMAA** - Temporal anti-aliasing
   - **Tone Mapping** - NEUTRAL tone mapping for warm, inviting appearance

## Animation Implementation

### Three.js AnimationMixer
Clips define group-level animation tracks:
- Position: Movement through space
- Quaternion: Rotation (body facing direction)

### Frame-Based Supplementary Animation
Arm movements driven by `useFrame` hook:
- Walk swinging: Sine-based arm rotation tied to walk cycle
- Wave: Cosine-based hand up/down with elbow raise
- Idle: Default arm rest position

## Styling

The page uses a gradient background (clay: purple-tinted, color: warm sand) with:
- Header bar with title and look toggle
- Full-screen canvas for 3D scene
- Responsive camera framing

## Future Enhancements

- Full skeletal animation with IK for arm/leg reach
- Cloth simulation for hair and clothing
- Emotion expressions (blinking, brow movement)
- Bench asset integration for sit animation
- More character customization options
- Procedural clothing variations
- Interactive character selection and pose manipulation
