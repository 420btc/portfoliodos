import React from "react";
import { Modal, ModalContent, ModalBody, ModalHeader, Button } from "@heroui/react";

interface PromoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const services = [
  "Diseño a medida",
  "Rendimiento y SEO",
  "Acompañamiento tras el lanzamiento",
];

export const PromoModal: React.FC<PromoModalProps> = ({ isOpen, onClose }) => {
  const handleContact = () => {
    window.location.href =
      "mailto:carlospfreire1@gmail.com?subject=Consulta%20sobre%20un%20proyecto%20web";
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      placement="center"
      classNames={{
        base: "bg-background border border-default-200 shadow-xl",
        closeButton: "text-default-400 hover:bg-default-100 transition-colors",
        header: "px-6 sm:px-8 pt-6 sm:pt-8 pb-4",
        body: "px-6 sm:px-8 pb-6 sm:pb-8",
      }}
    >
      <ModalContent>
        <ModalHeader className="flex flex-col items-start gap-2">
          <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-default-500">
            Disponible para nuevos proyectos
          </span>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
            ¿Tienes un proyecto en mente?
          </h2>
        </ModalHeader>

        <ModalBody>
          <p className="text-sm sm:text-base leading-relaxed text-default-600">
            Diseño y desarrollo webs rápidas, cuidadas y hechas a medida para tu negocio.
            Sin plantillas ni atajos.
          </p>

          <ul className="mt-2 border-y border-default-100">
            {services.map((service) => (
              <li
                key={service}
                className="flex items-center gap-3 py-3 text-sm text-default-600"
              >
                <span className="h-px w-3 flex-shrink-0 bg-default-300" />
                {service}
              </li>
            ))}
          </ul>

          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
            <Button
              variant="light"
              onPress={onClose}
              className="text-default-500"
            >
              Ahora no
            </Button>
            <Button
              onPress={handleContact}
              className="bg-foreground font-medium text-background"
            >
              Hablemos de tu proyecto
            </Button>
          </div>

          <p className="text-xs text-default-400">
            carlospfreire1@gmail.com
          </p>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
};
