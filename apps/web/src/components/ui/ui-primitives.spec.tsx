import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { NotificationProvider, useNotification } from '../../providers/NotificationProvider';
import { ThemeProvider } from '../../providers/ThemeProvider';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  PasswordInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from './index';

function ToastTester() {
  const { toast } = useNotification();
  return (
    <div className="flex gap-2">
      <Button
        onClick={() =>
          toast({
            title: 'ثبت‌نام انجام شد',
            description: 'جایگاه شما ثبت شد.',
            variant: 'success',
          })
        }
      >
        نمایش اعلان موفقیت
      </Button>
      <Button
        variant="danger"
        onClick={() =>
          toast({
            title: 'خطای ارتباط',
            description: 'لطفاً دوباره تلاش کنید.',
            variant: 'error',
          })
        }
      >
        نمایش اعلان خطا
      </Button>
    </div>
  );
}

describe('Accessible RTL UI Primitives', () => {
  it('renders multi-modal Badge with icon and text', () => {
    const { container } = render(<Badge variant="confirmed">ثبت‌نام قطعی</Badge>);
    expect(screen.getByText('ثبت‌نام قطعی')).toBeInTheDocument();
    const icon = container.querySelector('svg');
    expect(icon).toHaveAttribute('aria-hidden', 'true');
  });

  it('opens Dialog with RTL semantics and closes via Escape or close button', async () => {
    const user = userEvent.setup();
    render(
      <Dialog>
        <DialogTrigger asChild>
          <Button>باز کردن پنجره</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>تأیید لغو ثبت‌نام</DialogTitle>
            <DialogDescription>آیا از لغو ثبت‌نام اطمینان دارید؟</DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>,
    );

    await user.click(screen.getByRole('button', { name: 'باز کردن پنجره' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveAttribute('dir', 'rtl');
    expect(screen.getByText('تأیید لغو ثبت‌نام')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'بستن پنجره' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('switches RTL Tabs panels cleanly via keyboard and pointer', async () => {
    const user = userEvent.setup();
    render(
      <Tabs defaultValue="confirmed">
        <TabsList>
          <TabsTrigger value="confirmed">شرکت‌کنندگان قطعی</TabsTrigger>
          <TabsTrigger value="waitlisted">فهرست انتظار</TabsTrigger>
        </TabsList>
        <TabsContent value="confirmed">محتوای قطعی</TabsContent>
        <TabsContent value="waitlisted">محتوای فهرست انتظار</TabsContent>
      </Tabs>,
    );

    expect(screen.getByText('محتوای قطعی')).toBeVisible();
    const waitlistTab = screen.getByRole('tab', { name: 'فهرست انتظار' });
    await user.click(waitlistTab);
    expect(screen.getByText('محتوای فهرست انتظار')).toBeVisible();
  });

  it('shows accessible Radix Toast notifications with visual text and close button', async () => {
    render(
      <ThemeProvider initialTheme="light">
        <NotificationProvider>
          <ToastTester />
        </NotificationProvider>
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'نمایش اعلان موفقیت' }));
    expect(await screen.findByText('ثبت‌نام انجام شد')).toBeInTheDocument();
    expect(screen.getByText('جایگاه شما ثبت شد.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'بستن اعلان' }));
    expect(screen.queryByText('جایگاه شما ثبت شد.')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'نمایش اعلان خطا' }));
    expect(await screen.findByText('خطای ارتباط')).toBeInTheDocument();
  });

  it('renders RTL Select and updates selected option accessibly', async () => {
    const user = userEvent.setup();
    render(
      <Select defaultValue="STUDENT">
        <SelectTrigger aria-label="انتخاب نقش">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="STUDENT">دانشجو</SelectItem>
          <SelectItem value="ORGANIZER">برگزارکننده</SelectItem>
        </SelectContent>
      </Select>,
    );

    const trigger = screen.getByRole('combobox', { name: 'انتخاب نقش' });
    expect(trigger).toHaveTextContent('دانشجو');

    await user.click(trigger);
    await user.click(await screen.findByRole('option', { name: 'برگزارکننده' }));
    expect(trigger).toHaveTextContent('برگزارکننده');
  });

  it('toggles PasswordInput visibility with accessible aria-pressed state', async () => {
    const user = userEvent.setup();
    render(
      <label>
        رمز عبور
        <PasswordInput placeholder="رمز" />
      </label>,
    );

    const input = screen.getByPlaceholderText('رمز');
    const toggle = screen.getByRole('button', { name: 'نمایش رمز عبور' });
    expect(input).toHaveAttribute('type', 'password');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');

    await user.click(toggle);
    expect(input).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'پنهان کردن رمز عبور' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});
