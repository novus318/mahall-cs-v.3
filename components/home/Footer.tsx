import Link from "next/link";
import { Phone, Mail, MapPin } from "lucide-react";

export default function Footer() {
  return (
    <footer className="bg-muted/50 border-t border-border">
      <div className="container mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-8">
          <div>
            <Link href="/" className="flex items-center gap-3 mb-4">
              <img
                src="/logo.png"
                alt="VELLAP KHADIMUL ISLAM JAMA-ATH COMMITTEE"
                className="h-12 w-auto"
              />
              <div className="pt-1">
                <p className="font-semibold leading-tight text-foreground">VELLAP KHADIMUL ISLAM JAMA-ATH COMMITTEE</p>
                <p className="text-xs text-muted-foreground">JAMA-ATH COMMITTEE</p>
              </div>
            </Link>
            <p className="text-muted-foreground text-sm leading-relaxed">
              VELLAP KHADIMUL ISLAM JAMA-ATH COMMITTEE - Serving the community with faith and unity
              in Payyanur, Kannur, Kerala since 1998.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-foreground mb-4">Quick Links</h3>
            <ul className="space-y-2">
              <li><Link href="/" className="text-muted-foreground hover:text-foreground text-sm">Home</Link></li>
              <li><Link href="/about" className="text-muted-foreground hover:text-foreground text-sm">About Us</Link></li>
              <li><Link href="/#services" className="text-muted-foreground hover:text-foreground text-sm">Services</Link></li>
              <li><Link href="/#donation" className="text-muted-foreground hover:text-foreground text-sm">Donation</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-foreground mb-4">Policies</h3>
            <ul className="space-y-2">
              <li><Link href="/privacy" className="text-muted-foreground hover:text-foreground text-sm">Privacy Policy</Link></li>
              <li><Link href="/terms" className="text-muted-foreground hover:text-foreground text-sm">Terms & Conditions</Link></li>
              <li><Link href="/refund" className="text-muted-foreground hover:text-foreground text-sm">Refund Policy</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-foreground mb-4">Contact</h3>
            <ul className="space-y-3">
              <li className="flex items-center gap-2 text-muted-foreground text-sm">
                <MapPin className="w-4 h-4 text-primary" />
                Thayineri, Payyanur, Kannur
              </li>
              <li className="flex items-center gap-2 text-muted-foreground text-sm">
                <Phone className="w-4 h-4 text-primary" />
                +91 9567234112
              </li>
              <li className="flex items-center gap-2 text-muted-foreground text-sm">
                <Mail className="w-4 h-4 text-primary" />
                vellapmahallu@gmail.com
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-border mt-8 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-muted-foreground text-sm">
            © {new Date().getFullYear()} VELLAP KHADIMUL ISLAM JAMA-ATH COMMITTEE. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
