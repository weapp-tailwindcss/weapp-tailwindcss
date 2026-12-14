import type { File } from '@babel/types'
import type { IJsHandlerOptions } from '../../types'
import { traverseFast } from '@babel/types'
import { defaultJsPreserveClass } from '../default-preserve'
import { transformLiteralText } from '../literal-transform'
import { getJsOptionsSignature, isPlainClassNameSet } from '../options-signature'

/** 仅当所有字面量即使位于类名上下文也无需改写时，才省去 NodePath 分配。 */
export function isUnchangedScript(ast: File, options: IJsHandlerOptions) {
  if (options.generateMap || options.moduleGraph || options.moduleSpecifierReplacements
    || options.wrapExpression || options.alwaysEscape || !isPlainClassNameSet(options.classNameSet)
    || getJsOptionsSignature(options) === undefined
    || (options.jsPreserveClass && options.jsPreserveClass !== defaultJsPreserveClass)) {
    return false
  }
  return !traverseFast(ast, (node) => {
    // eval 内部还需要递归解析，不能把它当普通字面量判断。
    if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === 'eval') {
      return traverseFast.stop
    }
    if (node.type === 'StringLiteral' || node.type === 'TemplateElement') {
      const value = node.type === 'StringLiteral' ? node.value : node.value.raw
      if (transformLiteralText(value, options, true) !== undefined) {
        return traverseFast.stop
      }
    }
    return undefined
  })
}
