import { describe, expect, it } from 'vitest'
import { validateProjectName, validateReplaceUrl } from '@/lib/prompts'

describe('validateProjectName', () => {
  it('accepts valid names', () => {
    expect(validateProjectName('my-app')).toBe(true)
    expect(validateProjectName('Project_01')).toBe(true)
  })

  it('rejects empty string', () => {
    expect(validateProjectName('')).toBe('项目名称不能为空')
    expect(validateProjectName('   ')).toBe('项目名称不能为空')
  })

  it('rejects names longer than 50 characters', () => {
    expect(validateProjectName('a'.repeat(51))).toBe('项目名称不能超过 50 个字符')
  })

  it('rejects illegal characters', () => {
    expect(validateProjectName('my app')).toBe('项目名称只能包含字母、数字、连字符和下划线')
    expect(validateProjectName('foo/bar')).toBe('项目名称只能包含字母、数字、连字符和下划线')
  })
})

describe('validateReplaceUrl', () => {
  it('accepts http and https URLs', () => {
    expect(validateReplaceUrl('https://github.com/user/')).toBe(true)
    expect(validateReplaceUrl('http://example.com/repo/')).toBe(true)
  })

  it('rejects non-http protocols', () => {
    expect(validateReplaceUrl('ftp://example.com/')).toBe('仅支持 http 或 https 协议')
  })

  it('rejects empty string', () => {
    expect(validateReplaceUrl('')).toBe('远程地址不能为空')
  })

  it('rejects malformed URLs', () => {
    expect(validateReplaceUrl('not-a-url')).toBe('请输入有效的 URL 地址')
  })
})
