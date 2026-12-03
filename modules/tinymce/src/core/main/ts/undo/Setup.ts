import { Arr, Cell, Type, Unicode } from '@ephox/katamari';

import type Editor from '../api/Editor';
import Env from '../api/Env';
import type { EditorEvent } from '../api/util/EventDispatcher';
import VK from '../api/util/VK';

import * as Levels from './Levels';
import { endTyping, setTyping } from './TypingState';
import type { Locks, NewUndoLevel, UndoLevel, UndoManager } from './UndoManagerTypes';

// The kind of keyboard edit the current typing state is made of. Switching kind ends the undo level.
type TypingRun = 'insert' | 'delete' | 'selection' | 'modified';

const isDeleteKey = (e: KeyboardEvent): boolean => e.keyCode === VK.BACKSPACE || e.keyCode === VK.DELETE;

// Ctrl, Meta and Alt (including Ctrl+Alt/AltGr) all change what a delete removes on some platform
const isModifiedDelete = (e: KeyboardEvent): boolean => isDeleteKey(e) && (e.ctrlKey || e.metaKey || e.altKey);

// IME composition keys report keyCode 229 ("Process")
const isImeProcessKey = (e: KeyboardEvent): boolean => e.keyCode === 229;

// Named keys such as Escape, Tab, F-keys and Dead have a multi-character key value.
// Enter and the delete keys keep their own handling.
const isNamedNonEditingKey = (e: KeyboardEvent): boolean =>
  Type.isString(e.key) && e.key.length !== 1 && e.key !== 'Enter' && !isDeleteKey(e);

// Keys that don't type a character. They can still start a typing state, so IME text
// gets a level, but they never switch the run kind.
const isNonPrintingKey = (e: KeyboardEvent): boolean =>
  isImeProcessKey(e) || isNamedNonEditingKey(e);

const nbspPattern = new RegExp(`&nbsp;|${Unicode.nbsp}`, 'g');

const getContentIgnoringNbsp = (level: NewUndoLevel): string =>
  (level.type === 'fragmented' ? level.fragments.join('') : level.content).replace(nbspPattern, ' ');

// Avoid adding non-typing undo levels for commands that could cause duplicate undo levels to be created
// or do not alter the editor content or selection in any way
const shouldIgnoreCommand = (cmd: string): boolean => {
  switch (cmd.toLowerCase()) {
    case 'undo':
    case 'redo':
    case 'mcefocus':
      return true;
    default:
      return false;
  }
};

export const registerEvents = (editor: Editor, undoManager: UndoManager, locks: Locks): void => {
  const isFirstTypedCharacter = Cell(false);
  const typingRun = Cell<TypingRun>('insert');

  const addNonTypingUndoLevel = (e?: EditorEvent<any>) => {
    setTyping(undoManager, false, locks);
    undoManager.add({}, e);
  };

  // A modified delete leaves an empty format caret, and removing it on the next keydown or mouseup rewrites the
  // whitespace around it (for example "one&nbsp; three" to "one &nbsp;three"). That isn't an edit, so a key
  // that only sees that change adds no undo level, otherwise undoing it would appear to do nothing.
  const isOnlyNbspChange = (): boolean =>
    !undoManager.hasRedo() && Arr.last(undoManager.data).exists((lastLevel) => {
      const level = Levels.createFromEditor(editor);
      return !Levels.isEq(editor.readonly, lastLevel, level) && getContentIgnoringNbsp(lastLevel) === getContentIgnoringNbsp(level);
    });

  const addKeyUndoLevel = (e?: EditorEvent<any>) => {
    if (isOnlyNbspChange()) {
      setTyping(undoManager, false, locks);
    } else {
      addNonTypingUndoLevel(e);
    }
  };

  const getTypingRun = (e: KeyboardEvent): TypingRun => {
    if (!isDeleteKey(e)) {
      return 'insert';
    } else if (isModifiedDelete(e)) {
      return 'modified';
    } else {
      return editor.selection.isCollapsed() ? 'delete' : 'selection';
    }
  };

  // setTyping is a no-op while the undo manager is locked, so the run kind may not apply then
  const startTyping = (run: TypingRun) => {
    undoManager.beforeChange();
    setTyping(undoManager, true, locks);
    typingRun.set(run);
    isFirstTypedCharacter.set(true);
  };

  // Add initial undo level when the editor is initialized
  editor.on('init', () => {
    undoManager.add();
  });

  // Get position before an execCommand is processed
  editor.on('BeforeExecCommand', (e) => {
    const cmd = e.command;

    if (!shouldIgnoreCommand(cmd)) {
      endTyping(undoManager, locks);
      undoManager.beforeChange();
    }
  });

  // Add undo level after an execCommand call was made
  editor.on('ExecCommand', (e) => {
    const cmd = e.command;

    if (!shouldIgnoreCommand(cmd)) {
      addNonTypingUndoLevel(e);
    }
  });

  editor.on('ObjectResizeStart cut', () => {
    undoManager.beforeChange();
  });

  editor.on('SaveContent ObjectResized blur', addNonTypingUndoLevel);
  editor.on('dragend', addNonTypingUndoLevel);

  editor.on('keyup', (e) => {
    const keyCode = e.keyCode;

    // If key is prevented then don't add undo level
    // This would happen on keyboard shortcuts for example
    if (e.isDefaultPrevented()) {
      return;
    }

    const isMeta = Env.os.isMacOS() && e.key === 'Meta';

    // Alt only ends the level for a delete, so Alt-typed characters still group into one level
    if ((keyCode >= 33 && keyCode <= 36) || (keyCode >= 37 && keyCode <= 40) || keyCode === 45 || e.ctrlKey || isMeta || isModifiedDelete(e)) {
      addKeyUndoLevel();
      editor.nodeChanged();
    } else if (isDeleteKey(e)) {
      editor.nodeChanged();
    }

    // Fire a TypingUndo event on the first character entered
    if (isFirstTypedCharacter.get() && undoManager.typing && !Levels.isEq(editor.readonly, Levels.createFromEditor(editor), undoManager.data[0])) {
      if (!editor.isDirty()) {
        editor.setDirty(true);
      }

      editor.dispatch('TypingUndo');
      isFirstTypedCharacter.set(false);
      editor.nodeChanged();
    }
  });

  editor.on('keydown', (e) => {
    const keyCode = e.keyCode;

    // If key is prevented then don't add undo level
    // This would happen on keyboard shortcuts for example
    if (e.isDefaultPrevented()) {
      return;
    }

    // Is character position keys left,right,up,down,home,end,pgdown,pgup,enter
    if ((keyCode >= 33 && keyCode <= 36) || (keyCode >= 37 && keyCode <= 40) || keyCode === 45) {
      if (undoManager.typing) {
        addNonTypingUndoLevel(e);
      }

      return;
    }

    const isModifierKey = (keyCode >= 16 && keyCode <= 20) || keyCode === 224 || keyCode === 91;
    // If key isn't Ctrl+Alt/AltGr
    const modKey = (e.ctrlKey && !e.altKey) || e.metaKey;
    if (isModifierKey || (modKey && !isDeleteKey(e))) {
      return;
    }

    const run = getTypingRun(e);
    // Selection and modifier deletes are standalone levels
    const isStandalone = run === 'selection' || run === 'modified';
    if (!undoManager.typing) {
      const isUnchanged = isOnlyNbspChange();
      startTyping(run);
      if (!isUnchanged) {
        undoManager.add({} as UndoLevel, e);
      }
    } else if (!e.repeat && !isNonPrintingKey(e) && (run !== typingRun.get() || isStandalone)) {
      // Switching between typing and deleting, or a standalone delete. A held key (repeat) keeps the run
      // it started in, so holding Backspace over a selection stays one level even once the selection is gone.
      addNonTypingUndoLevel(e);
      startTyping(run);
    }
  });

  editor.on('mousedown', (e) => {
    if (undoManager.typing) {
      addNonTypingUndoLevel(e);
    }
  });

  // Special inputType, currently only Chrome implements this: https://www.w3.org/TR/input-events-2/#x5.1.2-attributes
  const isInsertReplacementText = (event: EditorEvent<InputEvent>) => event.inputType === 'insertReplacementText';
  // Safari just shows inputType `insertText` but with data set to null so we can use that
  const isInsertTextDataNull = (event: EditorEvent<InputEvent>) => event.inputType === 'insertText' && event.data === null;
  const isInsertFromPasteOrDrop = (event: EditorEvent<InputEvent>) => event.inputType === 'insertFromPaste' || event.inputType === 'insertFromDrop';

  // For detecting when user has replaced text using the browser built-in spell checker or paste/drop events
  editor.on('input', (e) => {
    if (e.inputType && (isInsertReplacementText(e) || isInsertTextDataNull(e) || isInsertFromPasteOrDrop(e))) {
      addNonTypingUndoLevel(e);
    }
  });

  editor.on('AddUndo Undo Redo ClearUndos', (e) => {
    if (!e.isDefaultPrevented()) {
      editor.nodeChanged();
    }
  });
};

export const addKeyboardShortcuts = (editor: Editor): void => {
  editor.addShortcut('meta+z', '', 'Undo');
  editor.addShortcut('meta+y,meta+shift+z', '', 'Redo');
};
