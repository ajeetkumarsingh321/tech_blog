import TOCInline from 'pliny/ui/TOCInline'
import Pre from 'pliny/ui/Pre'
import type { MDXComponents } from 'mdx/types'
import Image from './Image'
import CustomLink from './Link'
import TableWrapper from './TableWrapper'
import InteractiveEmbed from './InteractiveEmbed'

export const components: MDXComponents = {
  Image,
  InteractiveEmbed,
  TOCInline,
  a: CustomLink,
  pre: Pre,
  table: TableWrapper,
}
