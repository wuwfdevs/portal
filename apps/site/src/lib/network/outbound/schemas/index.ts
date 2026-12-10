// Written by scripts/cds/fetch-schemas.mjs. Do not edit.
import profilesAudio from './profiles--audio.json'
import profilesBuildout from './profiles--buildout.json'
import profilesByline from './profiles--byline.json'
import profilesCorrection from './profiles--correction.json'
import profilesDocument from './profiles--document.json'
import profilesHasAudio from './profiles--has-audio.json'
import profilesHasCorrections from './profiles--has-corrections.json'
import profilesHasImages from './profiles--has-images.json'
import profilesHtmlBlock from './profiles--html-block.json'
import profilesImage from './profiles--image.json'
import profilesListenable from './profiles--listenable.json'
import profilesPublishable from './profiles--publishable.json'
import profilesRenderable from './profiles--renderable.json'
import profilesStory from './profiles--story.json'
import profilesText from './profiles--text.json'
import schemasAssetLink from './schemas--asset-link.json'
import schemasAudioFileLink from './schemas--audio-file-link.json'
import schemasContactLink from './schemas--contact-link.json'
import schemasCropLink from './schemas--crop-link.json'
import schemasDocumentId from './schemas--documentId.json'
import schemasExternalLink from './schemas--external-link.json'
import schemasHasLayout from './schemas--has-layout.json'
import schemasInternalDocumentLink from './schemas--internal-document-link.json'
import schemasLink from './schemas--link.json'
import schemasMediaLink from './schemas--media-link.json'
import schemasNoRelsLink from './schemas--no-rels-link.json'
import schemasNprWebsiteFields from './schemas--npr-website-fields.json'
import schemasSizableAsset from './schemas--sizable-asset.json'
import schemasTypeLink from './schemas--type-link.json'

/** NPR's schemas, keyed by the path CDS serves each from (`/v1/profiles/story`). */
export const CDS_SCHEMAS: Record<string, unknown> = {
  '/v1/profiles/audio': profilesAudio,
  '/v1/profiles/buildout': profilesBuildout,
  '/v1/profiles/byline': profilesByline,
  '/v1/profiles/correction': profilesCorrection,
  '/v1/profiles/document': profilesDocument,
  '/v1/profiles/has-audio': profilesHasAudio,
  '/v1/profiles/has-corrections': profilesHasCorrections,
  '/v1/profiles/has-images': profilesHasImages,
  '/v1/profiles/html-block': profilesHtmlBlock,
  '/v1/profiles/image': profilesImage,
  '/v1/profiles/listenable': profilesListenable,
  '/v1/profiles/publishable': profilesPublishable,
  '/v1/profiles/renderable': profilesRenderable,
  '/v1/profiles/story': profilesStory,
  '/v1/profiles/text': profilesText,
  '/v1/schemas/asset-link': schemasAssetLink,
  '/v1/schemas/audio-file-link': schemasAudioFileLink,
  '/v1/schemas/contact-link': schemasContactLink,
  '/v1/schemas/crop-link': schemasCropLink,
  '/v1/schemas/documentId': schemasDocumentId,
  '/v1/schemas/external-link': schemasExternalLink,
  '/v1/schemas/has-layout': schemasHasLayout,
  '/v1/schemas/internal-document-link': schemasInternalDocumentLink,
  '/v1/schemas/link': schemasLink,
  '/v1/schemas/media-link': schemasMediaLink,
  '/v1/schemas/no-rels-link': schemasNoRelsLink,
  '/v1/schemas/npr-website-fields': schemasNprWebsiteFields,
  '/v1/schemas/sizable-asset': schemasSizableAsset,
  '/v1/schemas/type-link': schemasTypeLink,
}
