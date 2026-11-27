import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { CATEGORIES } from './data/places.js'

const CAT_HEX = {
  fuchsia: '#c026d3', // Nuestro
  orange: '#ea580c',  // Plan / Ocio
  amber: '#d97706',   // Imprescindible
  violet: '#7c3aed',  // Secreto
  emerald: '#059669', // Naturaleza
  rose: '#e11d48',    // Pueblo
  sky: '#0284c7',     // Playa
}

export default function InteractiveMap({ places, tallies, onOpen }) {
  const mapContainerRef = useRef(null)
  const mapRef = useRef(null)
  const markersGroupRef = useRef(null)
  const onOpenRef = useRef(onOpen)
  onOpenRef.current = onOpen

  // Inicializar mapa de Leaflet optimizado para móvil (preferCanvas = true)
  useEffect(() => {
    if (!mapContainerRef.current) return

    const GC_BOUNDS = L.latLngBounds([27.55, -16.00], [28.30, -15.20])

    const map = L.map(mapContainerRef.current, {
      center: [27.95, -15.60],
      zoom: 10,
      minZoom: 9,
      maxZoom: 18,
      maxBounds: GC_BOUNDS,
      maxBoundsViscosity: 0.85,
      zoomControl: false, // Arriba a la derecha para no estorbar en móvil
      attributionControl: false, // Limpiar interfaz en móvil
      preferCanvas: true, // Optimización crítica de rendimiento en móvil
      wheelDebounceTime: 40,
      zoomSnap: 0.5,
    })

    L.control.zoom({ position: 'topright' }).addTo(map)

    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      subdomains: 'abcd',
      maxZoom: 19,
      updateWhenZooming: false, // Evita lag de recarga al hacer zoom en móvil
      updateWhenIdle: true,
    }).addTo(map)

    const group = L.layerGroup().addTo(map)
    mapRef.current = map
    markersGroupRef.current = group

    // Delegación de eventos para clics en botones del popup
    const handlePopupClick = (e) => {
      const btn = e.target.closest('[data-open-id]')
      if (btn) {
        const id = btn.getAttribute('data-open-id')
        if (onOpenRef.current) onOpenRef.current(id)
      }
    }
    mapContainerRef.current.addEventListener('click', handlePopupClick)

    return () => {
      mapContainerRef.current?.removeEventListener('click', handlePopupClick)
      map.remove()
      mapRef.current = null
    }
  }, [])

  // Actualizar marcadores ultraligeros para móvil: sin emojis, nombre DENTRO, color por categoría
  useEffect(() => {
    const group = markersGroupRef.current
    if (!group) return
    group.clearLayers()

    const seen = {}
    places.forEach((p) => {
      if (!p.coords) return
      let [lat, lng] = p.coords
      const key = `${lat.toFixed(4)},${lng.toFixed(4)}`
      if (seen[key]) {
        const count = seen[key]
        const angle = count * 137.5 * (Math.PI / 180)
        const dist = 0.0007 * Math.sqrt(count)
        lat += Math.cos(angle) * dist
        lng += Math.sin(angle) * dist
        seen[key] = count + 1
      } else {
        seen[key] = 1
      }

      const cat = CATEGORIES[p.category] || {}
      const color = CAT_HEX[cat.color] || '#0d9488'
      const tally = tallies[p.id] || {}
      const yes = tally.yes || 0
      const no = tally.no || 0

      // Fórmula de tamaño para bolita redonda según votos
      const baseSize = 34
      const rawSize = (baseSize * (1 + 0.25 * yes)) / (1 + 0.18 * no)
      const size = Math.round(Math.min(70, Math.max(26, rawSize)))
      const fontSize = Math.round(Math.min(22, Math.max(12, size * 0.42)))
      const borderWidth = size >= 50 ? 3.5 : size >= 38 ? 2.5 : 2

      // Bolita circular redonda con el número de votos dentro y el nombre por fuera (debajo)
      const iconHtml = `
        <div style="position: relative; width: ${size}px; height: ${size}px; display: flex; align-items: center; justify-content: center;">
          <div style="
            background: ${color};
            color: #ffffff;
            border: ${borderWidth}px solid #ffffff;
            border-radius: 50%;
            width: ${size}px;
            height: ${size}px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: ${fontSize}px;
            font-weight: 900;
            box-shadow: 0 2px 6px rgba(0,0,0,0.3);
            cursor: pointer;
            user-select: none;
            transition: transform 0.15s;
          " title="${p.name}">
            ${yes > 0 ? yes : ''}
          </div>
          <div style="
            position: absolute;
            top: ${size + 2}px;
            left: 50%;
            transform: translateX(-50%);
            background: rgba(255, 255, 255, 0.95);
            padding: 1px 5px;
            border-radius: 5px;
            border: 1px solid rgba(0,0,0,0.15);
            box-shadow: 0 1px 3px rgba(0,0,0,0.2);
            font-size: 11px;
            font-weight: 800;
            color: #0f172a;
            white-space: nowrap;
            pointer-events: none;
            z-index: 20;
          ">
            ${p.name}
          </div>
        </div>
      `

      const icon = L.divIcon({
        className: 'gc-map-ball',
        html: iconHtml,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        popupAnchor: [0, -(size / 2)],
      })

      const imgHtml = p.images?.[0]
        ? `<img src="${p.images[0]}" alt="" style="width:100%; height:110px; object-fit:cover; border-radius:10px; margin-bottom:8px;" />`
        : `<div style="width:100%; height:70px; background:${color}; border-radius:10px; display:flex; align-items:center; justify-content:center; font-weight:900; font-size:18px; color:white; margin-bottom:8px;">${p.name}</div>`

      const popupHtml = `
        <div style="min-width: 190px; max-width: 230px; font-family: system-ui, sans-serif; text-align: left;">
          ${imgHtml}
          <h4 style="font-size: 15px; font-weight: 800; color: #0f172a; margin: 0 0 2px 0; line-height: 1.2;">
            ${p.name}
          </h4>
          <div style="font-size: 12px; color: #64748b; margin-bottom: 8px;">
            📍 ${p.zone}
          </div>
          <div style="display: flex; gap: 8px; background: #f8fafc; padding: 6px 8px; border-radius: 8px; margin-bottom: 10px; font-size: 12px; font-weight: 700;">
            <span style="color: #059669;">✅ ${yes} quieren ir</span>
            <span style="color: #e11d48;">🙅 ${no} pasan</span>
          </div>
          <button data-open-id="${p.id}" style="
            width: 100%;
            background: ${color};
            color: white;
            border: none;
            padding: 9px 12px;
            border-radius: 10px;
            font-size: 13px;
            font-weight: 800;
            cursor: pointer;
            box-shadow: 0 2px 4px rgba(0,0,0,0.15);
          ">
            Ver detalles y votar 🗳️
          </button>
        </div>
      `

      L.marker([lat, lng], {
        icon,
        zIndexOffset: yes * 100, // Eleva las bolitas con más votos por encima de las demás
      })
        .bindPopup(popupHtml, {
          closeButton: true,
          className: 'gc-custom-popup',
        })
        .addTo(group)
    })
  }, [places, tallies])

  return (
    <div className="relative w-full overflow-hidden rounded-3xl bg-slate-100 shadow-md ring-1 ring-slate-200 h-[75vh] min-h-[450px] max-h-[850px]">
      {/* Leyenda de colores por categoría */}
      <div className="absolute top-3 left-3 z-[400] flex flex-wrap gap-1 max-w-[80%] bg-white/90 p-2 rounded-2xl shadow-sm backdrop-blur ring-1 ring-slate-200/60 text-[10px] sm:text-xs font-bold">
        {Object.entries(CATEGORIES).map(([k, c]) => (
          <span key={k} className="flex items-center gap-1 px-2 py-0.5 rounded-full text-white shadow-2xs" style={{ background: CAT_HEX[c.color] || '#0d9488' }}>
            {c.label}
          </span>
        ))}
      </div>

      <div ref={mapContainerRef} className="h-full w-full z-0 touch-pan-x touch-pan-y" />
    </div>
  )
}
