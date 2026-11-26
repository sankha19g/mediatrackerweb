/**
 * Rotten Tomatoes API Client using public search service
 */
export const fetchRottenTomatoesData = async ({ title, type, year }) => {
  if (!title) return null

  try {
    const cleanTitle = title
      .replace(/[:\-_/\\#?]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()

    const res = await fetch(
      'https://79frdp12pn-dsn.algolia.net/1/indexes/*/queries?x-algolia-application-id=79FRDP12PN&x-algolia-api-key=175588f6e5f8319b27702e4cc4013561',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requests: [
            { indexName: 'content_rt', query: cleanTitle, params: 'hitsPerPage=8' },
            { indexName: 'content_rt', query: title, params: 'hitsPerPage=8' }
          ]
        })
      }
    )

    if (!res.ok) return null
    const json = await res.json()
    const allHits = [...(json.results?.[0]?.hits || []), ...(json.results?.[1]?.hits || [])]
    const uniqueHits = Array.from(new Map(allHits.map(h => [h.objectID || h.emsId, h])).values())

    if (uniqueHits.length === 0) return null

    const targetType = type === 'tv' ? 'tv' : 'movie'
    const parsedYear = year ? parseInt(year, 10) : null
    const lowerTitle = title.toLowerCase().trim()

    // 1. Exact title match + type match + year match (within 1 year)
    let match = uniqueHits.find(h =>
      h.type === targetType &&
      h.title?.toLowerCase()?.trim() === lowerTitle &&
      (!parsedYear || !h.releaseYear || Math.abs(h.releaseYear - parsedYear) <= 1)
    )

    // 2. Exact title match + type match
    if (!match) {
      match = uniqueHits.find(h =>
        h.type === targetType &&
        h.title?.toLowerCase()?.trim() === lowerTitle
      )
    }

    // 3. Type match + year match
    if (!match && parsedYear) {
      match = uniqueHits.find(h =>
        h.type === targetType &&
        h.releaseYear &&
        Math.abs(h.releaseYear - parsedYear) <= 1
      )
    }

    // 4. Any hit with matching type
    if (!match) {
      match = uniqueHits.find(h => h.type === targetType)
    }

    // 5. Fallback to first hit
    if (!match) {
      match = uniqueHits[0]
    }

    if (!match) return null

    const rt = match.rottenTomatoes || {}
    const criticsScore = rt.criticsScore != null ? rt.criticsScore : null
    const audienceScore = rt.audienceScore != null ? rt.audienceScore : null

    return {
      title: match.title,
      type: match.type,
      year: match.releaseYear,
      tomatometer: criticsScore != null ? `${criticsScore}%` : null,
      popcornmeter: audienceScore != null ? `${audienceScore}%` : null,
      criticsScore,
      audienceScore,
      criticsIconUrl: rt.criticsIconUrl || null,
      audienceIconUrl: rt.audienceIconUrl || null,
      certifiedFresh: !!rt.certifiedFresh,
      vanity: match.vanity || null,
      url: match.vanity
        ? `https://www.rottentomatoes.com/${match.type === 'tv' ? 'tv' : 'm'}/${match.vanity}`
        : `https://www.rottentomatoes.com/search?search=${encodeURIComponent(title)}`,
      raw: match
    }
  } catch (err) {
    console.warn('Failed to fetch Rotten Tomatoes data:', err)
    return null
  }
}

