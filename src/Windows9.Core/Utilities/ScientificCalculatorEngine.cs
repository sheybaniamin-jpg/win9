using System.Globalization;
using Windows9.Core.Models;

namespace Windows9.Core.Utilities;

/// <summary>
/// Full-featured standard & scientific calculator engine with recursive-descent parsing,
/// operator precedence, parentheses, trigonometric/logarithmic/power functions, percentage,
/// memory registers (MC, MR, M+, M-, MS), and evaluation history.
/// </summary>
public sealed class ScientificCalculatorEngine
{
    private double _memoryValue;
    private readonly List<CalculatorHistoryItem> _history = [];

    public double MemoryValue => _memoryValue;
    public bool HasMemory => Math.Abs(_memoryValue) > double.Epsilon;
    public IReadOnlyList<CalculatorHistoryItem> History => _history;
    public bool UseDegrees { get; set; } = true;

    public void MemoryClear() => _memoryValue = 0;
    public double MemoryRecall() => _memoryValue;
    public void MemoryStore(double value) => _memoryValue = value;
    public void MemoryAdd(double value) => _memoryValue += value;
    public void MemorySubtract(double value) => _memoryValue -= value;
    public void ClearHistory() => _history.Clear();

    public (bool Success, double Value, string Formatted, string? Error) Evaluate(string expression)
    {
        if (string.IsNullOrWhiteSpace(expression))
        {
            return (false, 0, "0", "Empty expression");
        }

        try
        {
            var normalized = expression
                .Replace("×", "*")
                .Replace("÷", "/")
                .Replace("−", "-")
                .Replace("π", Math.PI.ToString("R", CultureInfo.InvariantCulture))
                .Replace(" ", string.Empty);

            var parser = new ExpressionParser(normalized, UseDegrees);
            var value = parser.Parse();

            if (double.IsNaN(value) || double.IsInfinity(value))
            {
                return (false, 0, "Error", "Undefined mathematical result");
            }

            // Round microscopic floating-point noise (e.g. sin(pi) = 1.22e-16)
            if (Math.Abs(value) < 1e-14)
            {
                value = 0;
            }

            var formatted = value.ToString("G12", CultureInfo.InvariantCulture);
            _history.Insert(0, new CalculatorHistoryItem
            {
                Expression = expression.Trim(),
                Result = formatted,
                TimestampUtc = DateTimeOffset.UtcNow
            });
            if (_history.Count > 100)
            {
                _history.RemoveRange(100, _history.Count - 100);
            }

            return (true, value, formatted, null);
        }
        catch (Exception ex)
        {
            return (false, 0, "Error", ex.Message);
        }
    }

    private sealed class ExpressionParser(string input, bool useDegrees)
    {
        private int _pos;

        public double Parse()
        {
            var result = ParseAddSubtract();
            if (_pos < input.Length)
            {
                throw new FormatException($"Unexpected character '{input[_pos]}' at position {_pos}.");
            }
            return result;
        }

        private double ParseAddSubtract()
        {
            var left = ParseMultiplyDivide();
            while (_pos < input.Length)
            {
                var op = input[_pos];
                if (op is '+' or '-')
                {
                    _pos++;
                    var right = ParseMultiplyDivide();
                    left = op == '+' ? left + right : left - right;
                }
                else
                {
                    break;
                }
            }
            return left;
        }

        private double ParseMultiplyDivide()
        {
            var left = ParsePower();
            while (_pos < input.Length)
            {
                var op = input[_pos];
                if (op is '*' or '/' or '%')
                {
                    _pos++;
                    if (op == '%' && (_pos >= input.Length || input[_pos] is '+' or '-' or '*' or '/' or ')'))
                    {
                        left /= 100.0;
                        continue;
                    }
                    var right = ParsePower();
                    left = op switch
                    {
                        '*' => left * right,
                        '/' => right == 0 ? throw new DivideByZeroException("Division by zero.") : left / right,
                        '%' => left % right,
                        _ => left
                    };
                }
                else
                {
                    break;
                }
            }
            return left;
        }

        private double ParsePower()
        {
            var left = ParseUnary();
            if (_pos < input.Length && input[_pos] == '^')
            {
                _pos++;
                var right = ParsePower(); // Right-associative
                return Math.Pow(left, right);
            }
            return left;
        }

        private double ParseUnary()
        {
            if (_pos < input.Length && input[_pos] == '+')
            {
                _pos++;
                return ParseUnary();
            }
            if (_pos < input.Length && input[_pos] == '-')
            {
                _pos++;
                return -ParseUnary();
            }
            return ParsePostfix();
        }

        private double ParsePostfix()
        {
            var value = ParsePrimary();
            while (_pos < input.Length)
            {
                if (input[_pos] == '!')
                {
                    _pos++;
                    value = Factorial(value);
                }
                else if (input[_pos] == '%' && (_pos + 1 >= input.Length || input[_pos + 1] is '+' or '-' or '*' or '/' or ')' or '^'))
                {
                    _pos++;
                    value /= 100.0;
                }
                else
                {
                    break;
                }
            }
            return value;
        }

        private double ParsePrimary()
        {
            if (_pos >= input.Length)
            {
                throw new FormatException("Unexpected end of expression.");
            }

            if (input[_pos] == '(')
            {
                _pos++;
                var inner = ParseAddSubtract();
                if (_pos >= input.Length || input[_pos] != ')')
                {
                    throw new FormatException("Missing closing parenthesis.");
                }
                _pos++;
                return inner;
            }

            if (char.IsLetter(input[_pos]))
            {
                var start = _pos;
                while (_pos < input.Length && (char.IsLetterOrDigit(input[_pos]) || input[_pos] == '_'))
                {
                    _pos++;
                }

                var ident = input[start.._pos].ToLowerInvariant();
                if (ident == "pi") return Math.PI;
                if (ident == "e") return Math.E;

                if (_pos >= input.Length || input[_pos] != '(')
                {
                    throw new FormatException($"Unknown identifier '{ident}'.");
                }

                _pos++; // skip '('
                var arg = ParseAddSubtract();
                if (_pos >= input.Length || input[_pos] != ')')
                {
                    throw new FormatException($"Missing ')' for function '{ident}'.");
                }
                _pos++; // skip ')'

                return EvaluateFunction(ident, arg);
            }

            return ParseNumber();
        }

        private double ParseNumber()
        {
            var start = _pos;
            var hasDot = false;
            while (_pos < input.Length)
            {
                var c = input[_pos];
                if (char.IsDigit(c))
                {
                    _pos++;
                }
                else if (c == '.' && !hasDot)
                {
                    hasDot = true;
                    _pos++;
                }
                else if ((c is 'e' or 'E') && _pos > start)
                {
                    _pos++;
                    if (_pos < input.Length && input[_pos] is '+' or '-')
                    {
                        _pos++;
                    }
                }
                else
                {
                    break;
                }
            }

            if (_pos == start)
            {
                throw new FormatException($"Expected number at position {_pos}.");
            }

            var token = input[start.._pos];
            return double.Parse(token, CultureInfo.InvariantCulture);
        }

        private double EvaluateFunction(string fn, double arg)
        {
            double ToRad(double v) => useDegrees ? v * Math.PI / 180.0 : v;
            double FromRad(double v) => useDegrees ? v * 180.0 / Math.PI : v;

            return fn switch
            {
                "sin" => Math.Sin(ToRad(arg)),
                "cos" => Math.Cos(ToRad(arg)),
                "tan" => Math.Tan(ToRad(arg)),
                "asin" => FromRad(Math.Asin(arg)),
                "acos" => FromRad(Math.Acos(arg)),
                "atan" => FromRad(Math.Atan(arg)),
                "sqrt" => arg < 0 ? throw new ArgumentOutOfRangeException(nameof(arg), "Square root of negative number.") : Math.Sqrt(arg),
                "cbrt" => Math.Cbrt(arg),
                "abs" => Math.Abs(arg),
                "ln" => arg <= 0 ? throw new ArgumentOutOfRangeException(nameof(arg), "Logarithm of non-positive number.") : Math.Log(arg),
                "log" or "log10" => arg <= 0 ? throw new ArgumentOutOfRangeException(nameof(arg), "Logarithm of non-positive number.") : Math.Log10(arg),
                "exp" => Math.Exp(arg),
                "sq" => arg * arg,
                "inv" => arg == 0 ? throw new DivideByZeroException("Reciprocal of zero.") : 1.0 / arg,
                _ => throw new FormatException($"Unsupported function '{fn}'.")
            };
        }

        private static double Factorial(double value)
        {
            if (value < 0 || value > 170 || Math.Abs(value - Math.Floor(value)) > 1e-12)
            {
                throw new ArgumentOutOfRangeException(nameof(value), "Factorial requires an integer between 0 and 170.");
            }

            double acc = 1;
            for (var i = 2; i <= (int)value; i++)
            {
                acc *= i;
            }
            return acc;
        }
    }
}
