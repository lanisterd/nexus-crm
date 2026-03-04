import { google } from "googleapis"
import { LAYER_GOOGLE_TAG, LAYERS, type Layer } from "@/types"

export function getOAuthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/callback/google`
  )
}

export function getAuthUrl() {
  const client = getOAuthClient()
  return client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: [
      "https://www.googleapis.com/auth/contacts",
      "https://www.googleapis.com/auth/userinfo.email",
      "https://www.googleapis.com/auth/userinfo.profile",
    ],
  })
}

export async function fetchAllGoogleContacts(accessToken: string, refreshToken: string) {
  const client = getOAuthClient()
  client.setCredentials({ access_token: accessToken, refresh_token: refreshToken })
  const people = google.people({ version: "v1", auth: client })

  let allContacts: any[] = []
  let pageToken: string | undefined

  do {
    const res = await people.people.connections.list({
      resourceName: "people/me",
      pageSize: 1000,
      pageToken,
      personFields: "names,emailAddresses,phoneNumbers,organizations,memberships",
    })
    if (res.data.connections) allContacts = [...allContacts, ...res.data.connections]
    pageToken = res.data.nextPageToken ?? undefined
  } while (pageToken)

  return allContacts.map(parseGooglePerson)
}

export function parseGooglePerson(person: any) {
  const name = person.names?.[0] ?? {}
  const email = person.emailAddresses?.[0]?.value ?? null
  const phone = person.phoneNumbers?.[0]?.value ?? null
  const org   = person.organizations?.[0] ?? {}
  const memberships = (person.memberships ?? []) as any[]

  const nexusTag = memberships
    .map((m: any) => m.contactGroupMembership?.contactGroupId ?? "")
    .find((t: string) => LAYERS.map(l => LAYER_GOOGLE_TAG[l]).includes(t))

  const layerEntry = nexusTag
    ? Object.entries(LAYER_GOOGLE_TAG).find(([, v]) => v === nexusTag)
    : null

  return {
    google_resource_name: person.resourceName as string,
    first_name: (name.givenName ?? "").trim(),
    last_name:  (name.familyName ?? "").trim(),
    email,
    phone,
    company:        org.name  ?? null,
    role:           org.title ?? null,
    detected_layer: layerEntry ? (layerEntry[0] as Layer) : null,
  }
}

export async function pushLabelToGoogle(
  accessToken: string,
  refreshToken: string,
  resourceName: string,
  layer: Layer,
  notes: string
) {
  const client = getOAuthClient()
  client.setCredentials({ access_token: accessToken, refresh_token: refreshToken })
  const people = google.people({ version: "v1", auth: client })
  const tag = LAYER_GOOGLE_TAG[layer]

  const current = await people.people.get({ resourceName, personFields: "memberships,metadata" })
  const etag = current.data.etag

  // Keep non-nexus memberships, replace nexus one
  const memberships = (current.data.memberships ?? []).filter(
    (m: any) => !LAYERS.map(l => LAYER_GOOGLE_TAG[l]).includes(m.contactGroupMembership?.contactGroupId)
  )
  memberships.push({ contactGroupMembership: { contactGroupId: tag } })

  await people.people.updateContact({
    resourceName,
    updatePersonFields: "memberships,userDefined",
    requestBody: {
      etag,
      memberships,
      userDefined: [{ key: "nexus_notes", value: notes.slice(0, 500) }],
    },
  })
}
