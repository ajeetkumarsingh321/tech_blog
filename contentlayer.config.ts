/* eslint-disable @typescript-eslint/no-explicit-any */
import { defineDocumentType, makeSource } from 'contentlayer2/source-files'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import rehypePrismPlus from 'rehype-prism-plus'

export const Blog = defineDocumentType(() => ({
  name: 'Blog',
  filePathPattern: 'blog/**/*.mdx',
  contentType: 'mdx',
  fields: {
    title: { type: 'string', required: true },
    date: { type: 'date', required: true },
    lastmod: { type: 'date' },
    tags: { type: 'list', of: { type: 'string' }, default: [] },
    draft: { type: 'boolean' },
    summary: { type: 'string' },
    images: { type: 'list', of: { type: 'string' } },
    authors: { type: 'list', of: { type: 'string' }, default: ['default'] },
    structuredData: { type: 'json' },
    layout: { type: 'string' },
    toc: { type: 'json' },
  },
  computedFields: {
    slug: {
      type: 'string' as const,
      resolve: (doc: any) => doc._raw.flattenedPath.replace('blog/', ''),
    },
    path: {
      type: 'string' as const,
      resolve: (doc: any) => doc._raw.flattenedPath,
    },
    filePath: {
      type: 'string' as const,
      resolve: (doc: any) => doc._raw.sourceFilePath,
    },
  },
}))

export const Authors = defineDocumentType(() => ({
  name: 'Authors',
  filePathPattern: 'authors/**/*.mdx',
  contentType: 'mdx',
  fields: {
    name: { type: 'string', required: true },
    avatar: { type: 'string' },
    occupation: { type: 'string' },
    company: { type: 'string' },
    email: { type: 'string' },
    twitter: { type: 'string' },
    facebook: { type: 'string' },
    linkedin: { type: 'string' },
  },
  computedFields: {
    slug: {
      type: 'string' as const,
      resolve: (doc: any) => doc._raw.flattenedPath.replace('authors/', ''),
    },
  },
}))

/**
 * Browsers that implement MathML Core ignore `mathvariant` (except "normal"), so script,
 * blackboard and bold symbols would render as plain letters. Replace them with the matching
 * Unicode characters, and mark leading +/- signs as prefix operators for correct spacing.
 */
const MATH_ALPHABETS: Record<string, { upper: number; lower: number; digit?: number }> = {
  script: { upper: 0x1d49c, lower: 0x1d4b6 },
  'double-struck': { upper: 0x1d538, lower: 0x1d552, digit: 0x1d7d8 },
  bold: { upper: 0x1d400, lower: 0x1d41a, digit: 0x1d7ce },
}
const MATH_EXCEPTIONS: Record<string, Record<string, string>> = {
  script: {
    B: 'ℬ',
    E: 'ℰ',
    F: 'ℱ',
    H: 'ℋ',
    I: 'ℐ',
    L: 'ℒ',
    M: 'ℳ',
    R: 'ℛ',
    e: 'ℯ',
    g: 'ℊ',
    o: 'ℴ',
  },
  'double-struck': { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' },
}

function toMathAlphabet(text: string, variant: string) {
  const { upper, lower, digit } = MATH_ALPHABETS[variant]
  return Array.from(text, (ch) => {
    const exception = MATH_EXCEPTIONS[variant]?.[ch]
    if (exception) return exception
    if (/[A-Z]/.test(ch)) return String.fromCodePoint(upper + ch.charCodeAt(0) - 65)
    if (/[a-z]/.test(ch)) return String.fromCodePoint(lower + ch.charCodeAt(0) - 97)
    if (digit && /[0-9]/.test(ch)) return String.fromCodePoint(digit + Number(ch))
    return ch
  }).join('')
}

function rehypeMathmlCompat() {
  const visit = (node: any) => {
    const variant = node.properties?.mathvariant ?? node.properties?.mathVariant
    if (variant && MATH_ALPHABETS[variant]) {
      for (const child of node.children) {
        if (child.type === 'text') child.value = toMathAlphabet(child.value, variant)
      }
      delete node.properties.mathvariant
      delete node.properties.mathVariant
    }
    const children = node.children ?? []
    children.forEach((child: any, i: number) => {
      const sign = child.tagName === 'mo' && child.children[0]?.value
      const previous = children[i - 1]
      if (
        (sign === '+' || sign === '−') &&
        previous?.tagName === 'mo' &&
        /^[(,=[]$/.test(previous.children[0]?.value ?? '')
      ) {
        child.properties = { ...child.properties, form: 'prefix', lspace: '0', rspace: '0' }
      }
      visit(child)
    })
  }
  return visit
}

export default makeSource({
  contentDirPath: 'data',
  documentTypes: [Blog, Authors],
  mdx: {
    remarkPlugins: [remarkGfm, remarkMath],
    rehypePlugins: [
      [rehypeKatex, { output: 'mathml' }],
      rehypeMathmlCompat,
      [rehypePrismPlus, { ignoreMissing: true }],
    ],
  },
})
