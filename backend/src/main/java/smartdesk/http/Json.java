package smartdesk.http;

import java.lang.reflect.RecordComponent;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Minimal JSON reader and writer, so the backend needs no libraries.
 *
 * <p>Reading gives: objects as {@code Map<String, Object>} (keys in order), arrays as {@code List<Object>},
 * strings, numbers ({@code Long} for whole numbers, otherwise {@code Double}), booleans and null.
 *
 * <p>Writing accepts those types plus records (written as objects, fields in declaration order) and enums
 * (written as their name).
 */
public final class Json {
    private static final int MAX_DEPTH = 64;

    private Json() {}

    /** Thrown when the text is not valid JSON. */
    public static final class ParseException extends RuntimeException {
        private static final long serialVersionUID = 1L;

        ParseException(String message) {
            super(message);
        }
    }

    /** Parses a JSON object or array (like Express, other top-level values are rejected). */
    public static Object parse(String text) {
        return new Parser(text).document();
    }

    public static String write(Object value) {
        StringBuilder out = new StringBuilder();
        write(value, out);
        return out.toString();
    }

    // ---------------------------------------------------------------- writing

    private static void write(Object value, StringBuilder out) {
        if (value == null) {
            out.append("null");
        } else if (value instanceof String s) {
            writeString(s, out);
        } else if (value instanceof Boolean || value instanceof Integer || value instanceof Long) {
            out.append(value);
        } else if (value instanceof Number n) {
            double d = n.doubleValue();
            if (!Double.isFinite(d)) out.append("null");
            else if (d == Math.rint(d) && Math.abs(d) < 1e15) out.append((long) d);
            else out.append(d);
        } else if (value instanceof Enum<?> e) {
            writeString(e.name(), out);
        } else if (value instanceof Map<?, ?> map) {
            out.append('{');
            boolean first = true;
            for (Map.Entry<?, ?> entry : map.entrySet()) {
                if (!first) out.append(',');
                first = false;
                writeString(String.valueOf(entry.getKey()), out);
                out.append(':');
                write(entry.getValue(), out);
            }
            out.append('}');
        } else if (value instanceof Collection<?> list) {
            out.append('[');
            boolean first = true;
            for (Object item : list) {
                if (!first) out.append(',');
                first = false;
                write(item, out);
            }
            out.append(']');
        } else if (value.getClass().isRecord()) {
            out.append('{');
            boolean first = true;
            for (RecordComponent component : value.getClass().getRecordComponents()) {
                if (!first) out.append(',');
                first = false;
                writeString(component.getName(), out);
                out.append(':');
                write(readComponent(value, component), out);
            }
            out.append('}');
        } else {
            throw new IllegalArgumentException("Cannot write " + value.getClass().getName() + " as JSON");
        }
    }

    private static Object readComponent(Object record, RecordComponent component) {
        try {
            return component.getAccessor().invoke(record);
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException("Cannot read " + component.getName(), e);
        }
    }

    private static void writeString(String s, StringBuilder out) {
        out.append('"');
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '"' -> out.append("\\\"");
                case '\\' -> out.append("\\\\");
                case '\n' -> out.append("\\n");
                case '\r' -> out.append("\\r");
                case '\t' -> out.append("\\t");
                case '\b' -> out.append("\\b");
                case '\f' -> out.append("\\f");
                default -> {
                    if (c < 0x20) out.append(String.format("\\u%04x", (int) c));
                    else out.append(c);
                }
            }
        }
        out.append('"');
    }

    // ---------------------------------------------------------------- reading

    private static final class Parser {
        private final String s;
        private int i;
        private int depth;

        Parser(String s) {
            this.s = s;
        }

        Object document() {
            skipWhitespace();
            if (i >= s.length() || (peek() != '{' && peek() != '[')) throw error("expected an object or array");
            Object value = value();
            skipWhitespace();
            if (i != s.length()) throw error("unexpected text after the JSON value");
            return value;
        }

        private Object value() {
            skipWhitespace();
            if (i >= s.length()) throw error("unexpected end of input");
            char c = peek();
            return switch (c) {
                case '{' -> object();
                case '[' -> array();
                case '"' -> string();
                case 't' -> literal("true", Boolean.TRUE);
                case 'f' -> literal("false", Boolean.FALSE);
                case 'n' -> literal("null", null);
                default -> {
                    if (c == '-' || (c >= '0' && c <= '9')) yield number();
                    throw error("unexpected character '" + c + "'");
                }
            };
        }

        private Map<String, Object> object() {
            enter();
            i++; // {
            Map<String, Object> map = new LinkedHashMap<>();
            skipWhitespace();
            if (consume('}')) return leave(map);
            do {
                skipWhitespace();
                if (i >= s.length() || peek() != '"') throw error("expected a property name");
                String key = string();
                skipWhitespace();
                expect(':');
                map.put(key, value());
                skipWhitespace();
            } while (consume(','));
            expect('}');
            return leave(map);
        }

        private List<Object> array() {
            enter();
            i++; // [
            List<Object> list = new ArrayList<>();
            skipWhitespace();
            if (consume(']')) return leave(list);
            do {
                list.add(value());
                skipWhitespace();
            } while (consume(','));
            expect(']');
            return leave(list);
        }

        private String string() {
            i++; // opening quote
            StringBuilder out = new StringBuilder();
            while (true) {
                if (i >= s.length()) throw error("unterminated string");
                char c = s.charAt(i++);
                if (c == '"') return out.toString();
                if (c < 0x20) throw error("control character in string");
                if (c != '\\') {
                    out.append(c);
                    continue;
                }
                if (i >= s.length()) throw error("unterminated string");
                char e = s.charAt(i++);
                switch (e) {
                    case '"' -> out.append('"');
                    case '\\' -> out.append('\\');
                    case '/' -> out.append('/');
                    case 'b' -> out.append('\b');
                    case 'f' -> out.append('\f');
                    case 'n' -> out.append('\n');
                    case 'r' -> out.append('\r');
                    case 't' -> out.append('\t');
                    case 'u' -> {
                        if (i + 4 > s.length()) throw error("bad unicode escape");
                        try {
                            out.append((char) Integer.parseInt(s.substring(i, i + 4), 16));
                        } catch (NumberFormatException ex) {
                            throw error("bad unicode escape");
                        }
                        i += 4;
                    }
                    default -> throw error("bad escape \\" + e);
                }
            }
        }

        private Object number() {
            int start = i;
            consume('-');
            if (consume('0')) {
                // a leading zero must stand alone
            } else if (i < s.length() && Character.isDigit(peek())) {
                while (i < s.length() && Character.isDigit(peek())) i++;
            } else {
                throw error("bad number");
            }
            boolean whole = true;
            if (consume('.')) {
                whole = false;
                digits();
            }
            if (i < s.length() && (peek() == 'e' || peek() == 'E')) {
                whole = false;
                i++;
                if (!consume('+')) consume('-');
                digits();
            }
            String text = s.substring(start, i);
            if (whole) {
                try {
                    return Long.parseLong(text);
                } catch (NumberFormatException tooBig) {
                    // fall through to double
                }
            }
            return Double.parseDouble(text);
        }

        private void digits() {
            if (i >= s.length() || !Character.isDigit(peek())) throw error("bad number");
            while (i < s.length() && Character.isDigit(peek())) i++;
        }

        private Object literal(String word, Object value) {
            if (!s.startsWith(word, i)) throw error("unexpected token");
            i += word.length();
            return value;
        }

        private void enter() {
            if (++depth > MAX_DEPTH) throw error("nested too deeply");
        }

        private <T> T leave(T value) {
            depth--;
            return value;
        }

        private char peek() {
            return s.charAt(i);
        }

        private boolean consume(char c) {
            if (i < s.length() && s.charAt(i) == c) {
                i++;
                return true;
            }
            return false;
        }

        private void expect(char c) {
            if (!consume(c)) throw error("expected '" + c + "'");
        }

        private void skipWhitespace() {
            while (i < s.length()) {
                char c = s.charAt(i);
                if (c != ' ' && c != '\n' && c != '\r' && c != '\t') return;
                i++;
            }
        }

        private ParseException error(String message) {
            return new ParseException(message + " at position " + i);
        }
    }
}
