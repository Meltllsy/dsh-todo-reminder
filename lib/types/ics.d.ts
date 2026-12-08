/**
 * ICS（RFC 5545）日历导出：未完成待办 → VEVENT + VALARM，供系统日历订阅。
 * 纯字符串拼装，只依赖 node: 内置模块；不引第三方日历库。
 * @module dsh-todo-reminder/ics
 */
import type { TodoItem } from './types.js';
/** 生成 ICS 的选项。 */
export interface CalendarOptions {
    /** 生成时间（默认 now），写进 DTSTAMP 与 X-WR-CALNAME 无关。 */
    now?: number;
    /** 日历显示名。 */
    name?: string;
}
/**
 * 把待办渲染成一份完整日历。
 * 只导出「未完成 + 有截止时间」的条目：没有截止时间的待办无法成为日历事件。
 */
export declare function buildCalendar(todos: readonly TodoItem[], options?: CalendarOptions): string;
