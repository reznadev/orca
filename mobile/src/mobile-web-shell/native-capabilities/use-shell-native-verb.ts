import { processDeviceStore } from '../../device-store/device-store'
import { useNativeImageActions } from '../../platform/image-actions/native-image-actions'
import { useNativePdfViewer } from '../../platform/pdf-viewing/native-pdf-view'
import { useNativeDeviceVerbs } from '../../platform/use-native-device-verbs'
import { useRpcClientContext } from '../../transport/connection/client-context'
import { BRIDGE_STORE_VERB } from '../bridge/native-capabilities/bridge-store-verb'
import {
  storageReadParamsSchema,
  type BridgeNativeVerb
} from '../bridge/native-capabilities/bridge-native-verbs'
import { serveDeviceStoreVerb } from './device-store-verb-server'
import { createDocumentNativeAuthority } from './document-native-authority'

export function useShellNativeVerb(
  hostId: string,
  clientId: string | null,
  sessionId: string | null,
  readWorkspaceKey: (key: string) => Promise<string | null>
) {
  const { getClientId } = useRpcClientContext()
  const serveDeviceVerb = useNativeDeviceVerbs(sessionId)
  const servePdfView = useNativePdfViewer(hostId, sessionId)
  const serveImageAction = useNativeImageActions(sessionId)
  const { isCurrent: hasNativeAuthority, fenceStorageWrite } = createDocumentNativeAuthority(
    hostId,
    clientId,
    getClientId
  )
  const serveNativeVerb = (verb: BridgeNativeVerb, params: unknown): Promise<unknown> => {
    if (!hasNativeAuthority()) {
      return verb === BRIDGE_STORE_VERB
        ? Promise.resolve({ refusal: 'unavailable' })
        : Promise.reject(new Error('the document has no current native authority'))
    }
    if (verb === BRIDGE_STORE_VERB) {
      return serveDeviceStoreVerb(processDeviceStore(), hostId, params)
    }
    return verb === 'native.storage.read'
      ? readWorkspaceKey(storageReadParamsSchema.parse(params).key).then((value) => ({ value }))
      : verb === 'native.pdf.view'
        ? servePdfView(params)
        : verb === 'native.image.act'
          ? serveImageAction(params)
          : serveDeviceVerb(verb, params)
  }
  return { fenceStorageWrite, serveNativeVerb }
}
